from django.test import TestCase

# Create your tests here.
from decimal import Decimal
from datetime import datetime, timezone
from django.contrib.auth.models import User
from django.test import SimpleTestCase, TestCase, RequestFactory, override_settings
from django.urls import reverse
import hashlib
import hmac
import json
from types import SimpleNamespace

from ntog.classifier import classify_transaction
from ntog.builder import get_ntog
from ntog.engine import EDGE_TYPES, NODE_TYPES
from ntog.constants import STAMP_DUTY_AMOUNT, STAMP_DUTY_TRIGGER
from core.serializers import RegisterSerializer, TransactionSerializer


class TransactionClassifierTests(SimpleTestCase):
    def tx(self, transaction_type, description='', amount='1000.00'):
        return SimpleNamespace(
            transaction_type=transaction_type,
            description=description,
            counterparty='Test counterparty',
            amount=Decimal(amount),
            source='manual',
        )

    def test_sale_is_taxable_candidate_with_vat_source(self):
        decision = classify_transaction(self.tx('sale', 'Invoice for consulting'))
        self.assertEqual(decision.label, 'taxable')
        self.assertIn('vat', decision.tax_types)
        self.assertIn('NTA25-VAT-143-147', decision.rule_ids)

    def test_transfer_is_not_treated_as_sale(self):
        decision = classify_transaction(self.tx('transfer_out', 'Transfer to supplier', '15000'))
        self.assertEqual(decision.label, 'non_taxable')
        self.assertIn('stamp_duty', decision.tax_types)

    def test_ambiguous_narration_needs_review(self):
        decision = classify_transaction(self.tx('sale', 'Owner draw'))
        self.assertEqual(decision.label, 'unknown')
        self.assertLess(decision.confidence, Decimal('0.75'))

    def test_payroll_is_paye_candidate(self):
        decision = classify_transaction(self.tx('payroll', 'October staff payroll'))
        self.assertEqual(decision.label, 'non_taxable')
        self.assertIn('paye', decision.tax_types)

    def test_purchase_requires_invoice_review_for_input_vat(self):
        decision = classify_transaction(self.tx('purchase', 'Office equipment supplier invoice', '250000'))
        self.assertEqual(decision.label, 'taxable')
        self.assertIn('input_vat_review', decision.tax_types)
        self.assertIn('NTA25-VAT-151-155', decision.rule_ids)

    def test_export_sale_is_zero_rated_candidate_not_ordinary_taxable_sale(self):
        decision = classify_transaction(self.tx('sale', 'Export shipment invoice', '1000000'))
        self.assertEqual(decision.label, 'zero_rated')
        self.assertLess(decision.confidence, Decimal('0.75'))
        self.assertIn('RBC-KEYWORD-ZERO-RATED-REVIEW', decision.rule_ids)

    def test_owner_draw_is_reviewed_even_when_recorded_as_sale(self):
        decision = classify_transaction(self.tx('sale', 'Owner draw / personal withdrawal', '200000'))
        self.assertEqual(decision.label, 'unknown')
        self.assertIn('RBC-KEYWORD-NON-SUPPLY-REVIEW', decision.rule_ids)

    def test_bank_fee_is_not_silently_treated_as_final_vat(self):
        decision = classify_transaction(self.tx('bank_fee', 'Electronic transfer fee', '50'))
        self.assertEqual(decision.label, 'taxable')
        self.assertIn('vat_review', decision.tax_types)
        self.assertLess(decision.confidence, Decimal('0.80'))

    def test_stamp_duty_threshold_is_exact(self):
        below = classify_transaction(self.tx('transfer_out', 'Transfer', '9999.99'))
        at_threshold = classify_transaction(self.tx('transfer_out', 'Transfer', '10000.00'))
        incoming = classify_transaction(self.tx('transfer_in', 'Transfer', '10000.00'))
        self.assertNotIn('stamp_duty', below.tax_types)
        self.assertIn('stamp_duty', at_threshold.tax_types)
        self.assertNotIn('stamp_duty', incoming.tax_types)


class RuleGraphValidationTests(SimpleTestCase):
    def setUp(self):
        self.graph = get_ntog()

    def test_graph_nodes_and_edges_use_declared_types(self):
        self.assertEqual(len(self.graph.nodes), 29)
        self.assertEqual(len(self.graph.edges), 19)
        for node in self.graph.nodes.values():
            self.assertIn(node.node_type, NODE_TYPES)
        for edge in self.graph.edges:
            self.assertIn(edge.edge_type, EDGE_TYPES)
            self.assertIn(edge.source, self.graph.nodes)
            self.assertIn(edge.target, self.graph.nodes)
            self.assertIn(edge, self.graph.adj[edge.source])
            self.assertIn(edge, self.graph.rev_adj[edge.target])

    def test_traversal_covers_every_component_node_and_edge(self):
        visited_nodes, visited_edges = self.graph.traverse_all_components()
        self.assertEqual(visited_nodes, set(self.graph.nodes))
        self.assertEqual(visited_edges, set(range(len(self.graph.edges))))

    def test_every_graph_legal_reference_resolves(self):
        from ntog.law_sources import LAW_SOURCES
        source_ids = {source['code'] for source in LAW_SOURCES}
        graph_refs = {
            ref
            for node in self.graph.nodes.values()
            for ref in node.attributes.get('source_refs', [])
        }
        self.assertEqual(graph_refs - source_ids, set())


class StampDutyCalculationTests(TestCase):
    def setUp(self):
        from core.models import TaxpayerProfile
        self.profile = TaxpayerProfile.objects.create(
            user=User.objects.create_user(username='stamp-duty-test'),
            taxpayer_type='individual',
        )

    def test_accumulated_amount_counts_only_qualifying_outgoing_transfers(self):
        from core.models import Transaction
        from osv.engine import compute_stamp_duty_accumulated

        month = datetime(2026, 10, 15, tzinfo=timezone.utc)
        Transaction.objects.create(profile=self.profile, transaction_type='transfer_out', amount=10000,
                                    timestamp=month, source='manual')
        Transaction.objects.create(profile=self.profile, transaction_type='transfer_out', amount=25000,
                                    timestamp=month, source='manual')
        Transaction.objects.create(profile=self.profile, transaction_type='transfer_out', amount=9999.99,
                                    timestamp=month, source='manual')
        Transaction.objects.create(profile=self.profile, transaction_type='transfer_in', amount=50000,
                                    timestamp=month, source='manual')
        Transaction.objects.create(profile=self.profile, transaction_type='transfer_out', amount=50000,
                                    timestamp=datetime(2026, 9, 15, tzinfo=timezone.utc), source='manual')

        self.assertEqual(STAMP_DUTY_TRIGGER, 10000)
        self.assertEqual(STAMP_DUTY_AMOUNT, 50)
        self.assertEqual(compute_stamp_duty_accumulated(self.profile, month), 100.0)


class ForecastingTests(SimpleTestCase):
    def test_baseline_forecast_requires_enough_history(self):
        from osv.forecast import forecast_linear
        result = forecast_linear([100, 120], periods=2)
        self.assertEqual(result.confidence, 'insufficient')
        self.assertEqual(result.values, [])

    def test_baseline_forecast_is_non_negative_and_backtestable(self):
        from osv.forecast import backtest_linear, forecast_linear
        result = forecast_linear([100, 110, 120, 130], periods=2)
        self.assertEqual(result.values, [140.0, 150.0])
        self.assertTrue(all(value >= 0 for value in result.values))
        metrics = backtest_linear([100, 110, 120, 130, 140], holdout=1)
        self.assertEqual(metrics['status'], 'ok')
        self.assertEqual(metrics['mae'], 0.0)


@override_settings(WHATSAPP_VERIFY_TOKEN='test-verify-token', WHATSAPP_APP_SECRET='test-app-secret')
class WhatsAppWebhookTests(TestCase):
    def test_meta_verification_returns_challenge(self):
        result = self.client.get('/api/webhooks/whatsapp/', {
            'hub.mode': 'subscribe',
            'hub.verify_token': 'test-verify-token',
            'hub.challenge': 'challenge-123',
        })
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.content, b'challenge-123')

    def test_signed_status_event_is_stored_idempotently(self):
        from core.models import WhatsAppWebhookEvent
        body = json.dumps({'entry': [{'changes': [{'value': {
            'metadata': {'phone_number_id': '123'},
            'statuses': [{'id': 'wamid.1', 'status': 'delivered', 'recipient_id': '234'}],
        }}]}]}).encode()
        signature = 'sha256=' + hmac.new(b'test-app-secret', body, hashlib.sha256).hexdigest()
        first = self.client.post('/api/webhooks/whatsapp/', body, content_type='application/json', HTTP_X_HUB_SIGNATURE_256=signature)
        second = self.client.post('/api/webhooks/whatsapp/', body, content_type='application/json', HTTP_X_HUB_SIGNATURE_256=signature)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(WhatsAppWebhookEvent.objects.count(), 1)

    def test_invalid_signature_is_rejected(self):
        result = self.client.post('/api/webhooks/whatsapp/', b'{}', content_type='application/json', HTTP_X_HUB_SIGNATURE_256='sha256=bad')
        self.assertEqual(result.status_code, 401)


class SecurityRegressionTests(TestCase):
    def test_admin_surface_is_disabled_by_default(self):
        from django.conf import settings
        self.assertFalse(settings.ENABLE_DJANGO_ADMIN)

    def test_registration_rejects_weak_password(self):
        serializer = RegisterSerializer(data={
            'username': 'weak-user', 'email': 'weak@example.com',
            'password': 'password', 'taxpayer_type': 'individual',
        })
        self.assertFalse(serializer.is_valid())
        self.assertIn('password', serializer.errors)

    def test_transaction_amount_must_be_positive(self):
        serializer = TransactionSerializer(data={
            'transaction_type': 'sale', 'amount': '-1',
            'timestamp': '2026-10-16T00:00:00Z', 'description': 'x',
            'counterparty': 'x', 'is_vat_applicable': True,
        })
        self.assertFalse(serializer.is_valid())
        self.assertIn('amount', serializer.errors)

    @override_settings(WHATSAPP_APP_SECRET='')
    def test_whatsapp_webhook_rejects_when_secret_is_not_configured(self):
        from core.views import WhatsAppWebhookView
        request = RequestFactory().post('/api/webhooks/whatsapp/', b'{}', content_type='application/json')
        result = WhatsAppWebhookView.as_view()(request)
        self.assertEqual(result.status_code, 503)
