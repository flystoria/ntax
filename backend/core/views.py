import os
import hmac
import hashlib
import logging
from urllib.parse import urlparse
from decimal import Decimal
from django.utils import timezone
from django.contrib.auth.models import User
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.http import HttpResponse, JsonResponse
from django.conf import settings
import json
from datetime import timedelta
from django.db.models import Avg, Count
from django.utils.dateparse import parse_datetime
from rest_framework import views, response, status, generics
from rest_framework.permissions import IsAuthenticated, AllowAny

from core.models import (
    TaxpayerProfile, OSVSnapshot, Transaction, FeedItem, ReliefRecord,
    ClassificationResult, TaxRuleSource,
    WhatsAppWebhookEvent,
    PushSubscription,
    TelemetryEvent,
)
from core.serializers import (
    RegisterSerializer, TaxpayerProfileSerializer, OSVSnapshotSerializer,
    TransactionSerializer, FeedItemSerializer, ReliefRecordSerializer,
    ClassificationResultSerializer, TaxRuleSourceSerializer,
)
from osv.engine import compute_osv
from reliefs.finder import find_eligible_reliefs
from ntog.builder import get_ntog
from ntog.classifier import classify_transaction
from banking.mono import exchange_token, get_account_details, get_transactions
from core.telemetry import record_event

logger = logging.getLogger(__name__)


class PushVapidKeyView(views.APIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def get(self, request):
        key = getattr(settings, 'PUSH_VAPID_PUBLIC_KEY', '')
        if not key:
            return response.Response({'configured': False}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return response.Response({'configured': True, 'publicKey': key})


class PushSubscriptionView(views.APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        payload = request.data or {}
        keys = payload.get('keys') or {}
        endpoint = str(payload.get('endpoint') or '').strip()
        p256dh = str(keys.get('p256dh') or '').strip()
        auth = str(keys.get('auth') or '').strip()
        parsed_endpoint = urlparse(endpoint)
        if (not endpoint or len(endpoint) > 1200 or parsed_endpoint.scheme != 'https'
                or not parsed_endpoint.netloc or not p256dh or len(p256dh) > 500
                or not auth or len(auth) > 500):
            return response.Response({'detail': 'A complete Push API subscription is required.'}, status=400)
        profile = request.user.taxpayerprofile
        subscription, _ = PushSubscription.objects.update_or_create(
            endpoint=endpoint,
            defaults={'profile': profile, 'p256dh': p256dh, 'auth': auth,
                      'user_agent': request.headers.get('User-Agent', '')[:1000], 'is_active': True},
        )
        return response.Response({'id': subscription.id, 'active': True}, status=status.HTTP_201_CREATED)

    def delete(self, request):
        endpoint = str(request.data.get('endpoint') or request.query_params.get('endpoint') or '').strip()
        if endpoint:
            PushSubscription.objects.filter(profile=request.user.taxpayerprofile, endpoint=endpoint).update(is_active=False)
        return response.Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_exempt, name='dispatch')
class DailyReminderJobView(views.APIView):
    """Vercel Cron fallback for deployments without a persistent Celery worker."""
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def get(self, request):
        expected = getattr(settings, 'CRON_SECRET', '')
        supplied = request.headers.get('Authorization', '')
        if not expected or not hmac.compare_digest(supplied, f'Bearer {expected}'):
            return response.Response({'detail': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)
        from core.tasks import send_due_reminders
        return response.Response(send_due_reminders())


@method_decorator(csrf_exempt, name='dispatch')
class WhatsAppWebhookView(views.APIView):
    """Meta verification endpoint and WhatsApp status/inbound event receiver."""
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def get(self, request):
        mode = request.query_params.get('hub.mode')
        token = request.query_params.get('hub.verify_token')
        challenge = request.query_params.get('hub.challenge')
        expected = getattr(settings, 'WHATSAPP_VERIFY_TOKEN', '')
        if mode == 'subscribe' and token and hmac.compare_digest(token, expected):
            return HttpResponse(challenge or '', content_type='text/plain')
        return HttpResponse('Forbidden', status=403)

    def post(self, request):
        raw_body = request.body
        app_secret = getattr(settings, 'WHATSAPP_APP_SECRET', '')
        signature = request.headers.get('X-Hub-Signature-256', '')
        if not app_secret or not signature:
            return HttpResponse('Webhook signature is not configured', status=503)
        if len(raw_body) > 1_000_000:
            return HttpResponse('Payload too large', status=413)
        expected = 'sha256=' + hmac.new(
            app_secret.encode('utf-8'), raw_body, hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(signature, expected):
            return HttpResponse('Invalid signature', status=401)

        try:
            payload = json.loads(raw_body.decode('utf-8'))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return JsonResponse({'error': 'Invalid JSON'}, status=400)
        if not isinstance(payload, dict):
            return JsonResponse({'error': 'Invalid webhook payload'}, status=400)

        stored = 0
        for entry in payload.get('entry', []):
            for change in entry.get('changes', []):
                value = change.get('value') or {}
                metadata = value.get('metadata') or {}
                for message in value.get('messages', []):
                    event_id = message.get('id')
                    if event_id:
                        _, created = WhatsAppWebhookEvent.objects.get_or_create(
                            event_id=event_id,
                            defaults={
                                'event_type': 'message',
                                'message_id': event_id,
                                'phone_number_id': metadata.get('phone_number_id', ''),
                                'sender_number': message.get('from', ''),
                                'payload': message,
                            },
                        )
                        stored += int(created)
                for status_item in value.get('statuses', []):
                    event_id = status_item.get('id')
                    if event_id:
                        _, created = WhatsAppWebhookEvent.objects.get_or_create(
                            event_id=f"status:{event_id}:{status_item.get('status', '')}",
                            defaults={
                                'event_type': 'status',
                                'message_id': event_id,
                                'status': status_item.get('status', ''),
                                'phone_number_id': metadata.get('phone_number_id', ''),
                                'sender_number': status_item.get('recipient_id', ''),
                                'payload': status_item,
                            },
                        )
                        stored += int(created)
        return JsonResponse({'status': 'received', 'stored': stored})


def classify_and_persist(transaction, profile):
    """Run the deterministic engine and retain an auditable decision snapshot."""
    decision = classify_transaction(transaction, profile)
    needs_review = decision.confidence < Decimal('0.75') or decision.label == 'unknown'
    transaction.classification_status = 'needs_review' if needs_review else 'classified'
    transaction.classification_label = decision.label
    transaction.classification_confidence = decision.confidence
    transaction.classification_reason = '; '.join(decision.reasons)
    transaction.classification_rule_ids = decision.rule_ids
    transaction.classified_at = timezone.now()
    transaction.classifier_version = decision.engine_version
    transaction.save(update_fields=[
        'classification_status', 'classification_label',
        'classification_confidence', 'classification_reason',
        'classification_rule_ids', 'classified_at', 'classifier_version',
    ])
    ClassificationResult.objects.create(
        transaction=transaction,
        label=decision.label,
        confidence=decision.confidence,
        tax_types=decision.tax_types,
        reasons=decision.reasons,
        rule_ids=decision.rule_ids,
        feature_snapshot=decision.feature_snapshot,
        engine_version=decision.engine_version,
    )
    record_event(
        profile=profile,
        event_name='classification_result',
        feature='transactions',
        metadata={
            'label': decision.label,
            'review_required': needs_review,
            'confidence_band': 'high' if decision.confidence >= Decimal('0.75') else 'review',
        },
    )
    return decision


class TelemetryEventView(views.APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        event_name = str(request.data.get('event_name') or 'frontend_event').strip()
        feature = str(request.data.get('feature') or 'frontend').strip()
        action = str(request.data.get('action') or '').strip()
        if not event_name or len(event_name) > 80 or len(feature) > 80 or len(action) > 80:
            return response.Response({'detail': 'Invalid telemetry event.'}, status=status.HTTP_400_BAD_REQUEST)
        record_event(
            profile=request.user.taxpayerprofile,
            event_name=event_name,
            feature=feature,
            method='CLIENT',
            metadata={'action': action} if action else {},
        )
        return response.Response(status=status.HTTP_204_NO_CONTENT)


class TelemetrySummaryView(views.APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        profile = request.user.taxpayerprofile
        events = TelemetryEvent.objects.filter(profile=profile)
        since = parse_datetime(request.query_params.get('since', '')) if request.query_params.get('since') else None
        if since:
            events = events.filter(created_at__gte=since)
        by_event = list(events.values('event_name').annotate(count=Count('id')).order_by('-count'))
        by_feature = list(events.values('feature').annotate(count=Count('id')).order_by('-count'))
        requests = events.filter(event_name='api_request')
        errors = events.filter(event_name='api_error')
        classifications = events.filter(event_name='classification_result')
        return response.Response({
            'total_events': events.count(),
            'api_requests': requests.count(),
            'api_errors': errors.count(),
            'average_request_duration_ms': round(requests.aggregate(value=Avg('duration_ms'))['value'] or 0, 1),
            'classification_results': classifications.count(),
            'review_required': classifications.filter(metadata__review_required=True).count(),
            'events_by_name': by_event,
            'events_by_feature': by_feature,
        })

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = RegisterSerializer

class ProfileView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def get(self, request):
        profile = request.user.taxpayerprofile
        serializer = TaxpayerProfileSerializer(profile)
        return response.Response(serializer.data)
        
    def put(self, request):
        profile = request.user.taxpayerprofile
        serializer = TaxpayerProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            # Recompute OSV immediately after profile update
            osv = compute_osv(profile)
            OSVSnapshot.objects.create(
                profile=profile,
                vat_liability=osv['vat_liability'],
                cit_liability=osv['cit_liability'],
                paye_liability=osv['paye_liability'],
                stamp_duty_accumulated=osv['stamp_duty_accumulated'],
                deadline_proximity_score=osv['deadline_proximity_score'],
                compliance_risk_score=osv['compliance_risk_score'],
                trigger_event='profile_update'
            )
            # Update feed items using CWNA
            from cwna.engine import run_cwna
            new_items = run_cwna(profile, osv, get_ntog())
            for item in new_items:
                FeedItem.objects.update_or_create(
                    profile=profile,
                    tax_type=item['tax_type'],
                    deadline=item['deadline'],
                    defaults={k: v for k, v in item.items() if k not in ['tax_type', 'deadline']}
                )
            return response.Response(serializer.data)
        return response.Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class OSVView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def get(self, request):
        profile = request.user.taxpayerprofile
        osv = compute_osv(profile)
        return response.Response(osv)

class FeedView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def get(self, request):
        profile = request.user.taxpayerprofile
        items = FeedItem.objects.filter(profile=profile).order_by('-notification_score')
        serializer = FeedItemSerializer(items, many=True)
        return response.Response(serializer.data)

class FeedReadView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def patch(self, request, pk):
        profile = request.user.taxpayerprofile
        try:
            item = FeedItem.objects.get(id=pk, profile=profile)
            item.is_read = True
            item.save()
            return response.Response({'status': 'read'})
        except FeedItem.DoesNotExist:
            return response.Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)

class ReliefView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def get(self, request):
        profile = request.user.taxpayerprofile
        reliefs = find_eligible_reliefs(profile, get_ntog())
        return response.Response(reliefs)

class ObligationsView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def get(self, request):
        profile = request.user.taxpayerprofile
        active = []
        if profile.is_vat_registered or profile.annual_turnover_estimate >= 50000000:
            active.append({
                'id': 'O_VAT',
                'name': 'VAT Obligation',
                'deadline_day': 21,
                'description': 'Standard VAT filing (7.5%) due by the 21st of the following month.'
            })
        if profile.employee_count > 0:
            active.append({
                'id': 'O_PAYE',
                'name': 'PAYE Obligation',
                'deadline_day': 10,
                'description': 'PAYE monthly remittance due by the 10th of the following month.'
            })
        if profile.taxpayer_type in ['limited_company', 'partnership', 'sole_trader']:
            active.append({
                'id': 'O_CIT',
                'name': 'CIT Obligation',
                'description': 'Companies Income Tax return due within 6 months of financial year end.'
            })
        return response.Response(active)

class TransactionView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def get(self, request):
        profile = request.user.taxpayerprofile
        txs = Transaction.objects.filter(profile=profile).order_by('-timestamp')
        serializer = TransactionSerializer(txs, many=True)
        return response.Response(serializer.data)
        
    def post(self, request):
        profile = request.user.taxpayerprofile
        serializer = TransactionSerializer(data=request.data)
        if serializer.is_valid():
            amount = Decimal(str(request.data.get('amount')))
            tx_type = request.data.get('transaction_type')
            
            # Classify first, then calculate only the tax effects supported by
            # the classification. This keeps the UI useful without silently
            # treating every sale as taxable.
            tx = serializer.save(
                profile=profile,
                source='manual'
            )
            decision = classify_and_persist(tx, profile)

            vat_amount = Decimal('0.00')
            if 'vat' in decision.tax_types and decision.label == 'taxable' and request.data.get('is_vat_applicable', True):
                vat_amount = amount * Decimal('0.075')
                
            stamp_duty = Decimal('0.00')
            if tx_type == 'transfer_out' and amount >= Decimal('10000.00'):
                stamp_duty = Decimal('50.00')
                
            tx.vat_amount = vat_amount
            tx.stamp_duty_charged = stamp_duty
            tx.save(update_fields=['vat_amount', 'stamp_duty_charged'])
            
            # Recompute OSV
            osv = compute_osv(profile)
            OSVSnapshot.objects.create(
                profile=profile,
                vat_liability=osv['vat_liability'],
                cit_liability=osv['cit_liability'],
                paye_liability=osv['paye_liability'],
                stamp_duty_accumulated=osv['stamp_duty_accumulated'],
                deadline_proximity_score=osv['deadline_proximity_score'],
                compliance_risk_score=osv['compliance_risk_score'],
                trigger_event=f'transaction_{tx.id}'
            )
            
            # Update feed
            from cwna.engine import run_cwna
            new_items = run_cwna(profile, osv, get_ntog())
            for item in new_items:
                FeedItem.objects.update_or_create(
                    profile=profile,
                    tax_type=item['tax_type'],
                    deadline=item['deadline'],
                    defaults={k: v for k, v in item.items() if k not in ['tax_type', 'deadline']}
                )
                
            return response.Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)
        return response.Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class TransactionClassificationView(views.APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request, pk):
        profile = request.user.taxpayerprofile
        try:
            tx = Transaction.objects.get(pk=pk, profile=profile)
        except Transaction.DoesNotExist:
            return response.Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        result = tx.classification_results.first()
        return response.Response(ClassificationResultSerializer(result).data if result else {
            'status': 'pending'
        })

    def post(self, request, pk):
        profile = request.user.taxpayerprofile
        try:
            tx = Transaction.objects.get(pk=pk, profile=profile)
        except Transaction.DoesNotExist:
            return response.Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        classify_and_persist(tx, profile)
        return response.Response(TransactionSerializer(tx).data)

class NeedsReviewView(views.APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        profile = request.user.taxpayerprofile
        txs = Transaction.objects.filter(profile=profile, classification_status='needs_review')
        return response.Response({
            'count': txs.count(),
            'results': TransactionSerializer(txs.order_by('-timestamp'), many=True).data,
        })

class RuleSourcesView(views.APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        from ntog.law_sources import LAW_SOURCES
        for source in LAW_SOURCES:
            TaxRuleSource.objects.update_or_create(
                code=source['code'], defaults=source
            )
        return response.Response(TaxRuleSourceSerializer(TaxRuleSource.objects.all(), many=True).data)

class RuleGraphView(views.APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        graph = get_ntog()
        return response.Response({
            'version': 'nta25-rbc-0.1.0',
            'nodes': [
                {'id': n.node_id, 'type': n.node_type, 'label': n.label, 'attributes': n.attributes}
                for n in graph.nodes.values()
            ],
            'edges': [
                {'source': e.source, 'target': e.target, 'type': e.edge_type,
                 'weight': e.weight, 'metadata': e.metadata}
                for e in graph.edges
            ],
        })

class MicroTaxView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def get(self, request):
        profile = request.user.taxpayerprofile
        txs = Transaction.objects.filter(profile=profile)
        stamp_duty_total = sum(tx.stamp_duty_charged for tx in txs)
        bank_fees = sum(tx.amount for tx in txs.filter(transaction_type='bank_fee'))
        vat_on_fees = bank_fees * Decimal('0.075')
        
        return response.Response({
            'stamp_duty_total': float(stamp_duty_total),
            'bank_fees_total': float(bank_fees),
            'vat_on_fees_total': float(vat_on_fees),
            'total_micro_tax': float(stamp_duty_total + bank_fees + vat_on_fees)
        })

class BankingLinkView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def post(self, request):
        profile = request.user.taxpayerprofile
        code = request.data.get('code')
        if not code:
            return response.Response({'error': 'Missing Mono authorization code'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            auth = exchange_token(code)
            account_id = auth.get('id') or auth.get('data', {}).get('id')
            if not account_id:
                return response.Response({'error': 'Mono did not return an account ID'}, status=status.HTTP_502_BAD_GATEWAY)
            details = get_account_details(account_id)
            account = details.get('data', {}).get('account') if isinstance(details.get('data'), dict) else details.get('data', {})
            account = account or details.get('account') or {}
            end = timezone.now().date()
            start = end - timezone.timedelta(days=365)
            imported = get_transactions(account_id, start.isoformat(), end.isoformat())
        except Exception:
            logger.exception('Mono link failed for profile %s', profile.pk)
            return response.Response({'error': 'Mono could not be reached or rejected the connection.'}, status=status.HTTP_502_BAD_GATEWAY)

        profile.mono_account_id = account_id
        profile.mono_linked_at = timezone.now()
        profile.save(update_fields=['mono_account_id', 'mono_linked_at', 'updated_at'])

        created_count = 0
        for item in imported:
            mono_id = item.get('mono_transaction_id')
            if not mono_id:
                continue
            tx, created = Transaction.objects.get_or_create(
                profile=profile,
                mono_transaction_id=mono_id,
                defaults={
                    'transaction_type': item['transaction_type'],
                    'amount': item['amount'],
                    'timestamp': item['timestamp'],
                    'description': item['description'],
                    'source': 'mono',
                },
            )
            if created:
                classify_and_persist(tx, profile)
                created_count += 1
        
        osv = compute_osv(profile)
        OSVSnapshot.objects.create(
            profile=profile,
            vat_liability=osv['vat_liability'],
            cit_liability=osv['cit_liability'],
            paye_liability=osv['paye_liability'],
            stamp_duty_accumulated=osv['stamp_duty_accumulated'],
            deadline_proximity_score=osv['deadline_proximity_score'],
            compliance_risk_score=osv['compliance_risk_score'],
            trigger_event='bank_link'
        )
        
        from cwna.engine import run_cwna
        new_items = run_cwna(profile, osv, get_ntog())
        for item in new_items:
            FeedItem.objects.update_or_create(
                profile=profile,
                tax_type=item['tax_type'],
                deadline=item['deadline'],
                defaults={k: v for k, v in item.items() if k not in ['tax_type', 'deadline']}
            )
            
        return response.Response({
            'status': 'success',
            'mono_account_id': profile.mono_account_id,
            'mono_linked_at': profile.mono_linked_at.isoformat(),
            'account': account,
            'transactions': created_count,
        })

class BankingUnlinkView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def delete(self, request):
        profile = request.user.taxpayerprofile
        profile.mono_account_id = None
        profile.mono_linked_at = None
        profile.save()
        return response.Response({'status': 'unlinked'})

class BankingSyncView(views.APIView):
    permission_classes = (IsAuthenticated,)
    
    def post(self, request):
        profile = request.user.taxpayerprofile
        if not profile.mono_account_id:
            return response.Response({'error': 'No linked bank account'}, status=status.HTTP_400_BAD_REQUEST)
        end = timezone.now().date()
        start = end - timezone.timedelta(days=365)
        try:
            imported = get_transactions(profile.mono_account_id, start.isoformat(), end.isoformat())
        except Exception:
            logger.exception('Mono sync failed for profile %s', profile.pk)
            return response.Response({'error': 'Mono could not be reached or rejected the sync.'}, status=status.HTTP_502_BAD_GATEWAY)

        created_count = 0
        for item in imported:
            mono_id = item.get('mono_transaction_id')
            if not mono_id:
                continue
            transaction, created = Transaction.objects.get_or_create(
                profile=profile,
                mono_transaction_id=mono_id,
                defaults={
                    'transaction_type': item['transaction_type'],
                    'amount': item['amount'],
                    'timestamp': item['timestamp'],
                    'description': item['description'],
                    'source': 'mono',
                },
            )
            if created:
                classify_and_persist(transaction, profile)
                created_count += 1
        
        osv = compute_osv(profile)
        OSVSnapshot.objects.create(
            profile=profile,
            vat_liability=osv['vat_liability'],
            cit_liability=osv['cit_liability'],
            paye_liability=osv['paye_liability'],
            stamp_duty_accumulated=osv['stamp_duty_accumulated'],
            deadline_proximity_score=osv['deadline_proximity_score'],
            compliance_risk_score=osv['compliance_risk_score'],
            trigger_event='bank_sync'
        )
        return response.Response({'status': 'sync_complete', 'transactions': created_count})

@method_decorator(csrf_exempt, name='dispatch')
class MonoWebhookView(views.APIView):
    permission_classes = (AllowAny,)
    
    def post(self, request):
        secret = os.environ.get('MONO_SECRET_KEY', '')
        signature = request.headers.get('Mono-Signature')
        if not secret:
            return response.Response({'error': 'Webhook signature is not configured'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if not signature:
            return response.Response({'error': 'Signature missing'}, status=status.HTTP_400_BAD_REQUEST)
        payload = request.body
        if len(payload) > 1_000_000:
            return response.Response({'error': 'Payload too large'}, status=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE)
        expected = hmac.new(secret.encode(), payload, hashlib.sha512).hexdigest()
        if not hmac.compare_digest(expected, signature):
            return response.Response({'error': 'Invalid signature'}, status=status.HTTP_401_UNAUTHORIZED)
            
        return response.Response({'status': 'verified'})

class RefundView(views.APIView):
    """
    Nigeria Tax Act 2025 Section 150 Tax Refund Engine.
    Computes Input VAT surplus, excess WHT credit deductions, and EMTL overcharges.
    """
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        profile = request.user.taxpayerprofile
        txs = Transaction.objects.filter(profile=profile)
        
        # 1. VAT Input Surplus (Purchases VAT > Sales VAT)
        sales_vat = sum((tx.vat_amount or Decimal('0.00')) for tx in txs.filter(transaction_type='sale'))
        purchases_vat = sum((tx.vat_amount or Decimal('0.00')) for tx in txs.filter(transaction_type='purchase'))
        vat_refund_due = max(Decimal('0.00'), purchases_vat - sales_vat)

        # 2. WHT Surplus (Client WHT deductions vs CIT liability)
        osv = compute_osv(profile)
        cit_liability = Decimal(str(osv.get('cit_liability', 0)))
        # Estimate WHT credit notes (10% on professional sales or recorded WHT)
        wht_deducted = sum((tx.amount * Decimal('0.10')) for tx in txs.filter(transaction_type='sale', classification_label='taxable'))
        wht_refund_due = max(Decimal('0.00'), wht_deducted - cit_liability)

        # 3. EMTL Overcharge (Transfers < ₦10,000 charged ₦50)
        emtl_overcharge = Decimal('0.00')
        for tx in txs.filter(transaction_type='transfer_out'):
            if tx.amount < Decimal('10000.00') and tx.stamp_duty_charged > Decimal('0.00'):
                emtl_overcharge += tx.stamp_duty_charged

        total_refund = vat_refund_due + wht_refund_due + emtl_overcharge

        return response.Response({
            'has_refund': total_refund > Decimal('0.00'),
            'total_refund': float(total_refund),
            'vat_refund_due': float(vat_refund_due),
            'wht_refund_due': float(wht_refund_due),
            'emtl_reversal_due': float(emtl_overcharge),
            'breakdown': [
                {
                    'type': 'VAT Input Tax Surplus Refund',
                    'amount': float(vat_refund_due),
                    'eligible': vat_refund_due > Decimal('0.00'),
                    'citation': 'Nigeria Tax Act 2025 Section 150 / FIRS VAT Form 002 Refund Provision',
                    'description': 'Input VAT paid on equipment and business purchases exceeds Output VAT collected on taxable sales.'
                },
                {
                    'type': 'Withholding Tax (WHT) Credit Note Refund / Offset',
                    'amount': float(wht_refund_due),
                    'eligible': wht_refund_due > Decimal('0.00'),
                    'citation': 'Companies Income Tax Act (CITA) Section 81 & TaxPro Max Credit Transfer',
                    'description': 'WHT deducted at source by clients exceeds assessed CIT on small business 0% tier.'
                },
                {
                    'type': 'EMTL / Stamp Duty Overcharge Bank Reversal',
                    'amount': float(emtl_overcharge),
                    'eligible': emtl_overcharge > Decimal('0.00'),
                    'citation': 'CBN Circular on Electronic Money Transfer Levy Deductibility',
                    'description': 'Stamp Duty levies incorrectly charged on transfers below statutory ₦10,000 threshold.'
                }
            ]
        })

class BatchClassifyView(views.APIView):
    """
    Runs the deterministic classification engine on all unclassified or pending transactions.
    """
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        profile = request.user.taxpayerprofile
        unclassified = Transaction.objects.filter(profile=profile, classification_status__in=['pending', 'needs_review'])
        count = 0
        for tx in unclassified:
            classify_and_persist(tx, profile)
            count += 1
        return response.Response({'status': 'classified', 'processed_count': count})

