from celery import shared_task
from datetime import date, timedelta
from django.conf import settings
from django.utils import timezone
from core.models import TaxpayerProfile, OSVSnapshot, FeedItem


def _send_push(subscription, title, body, url, tag):
    if not settings.PUSH_VAPID_PRIVATE_KEY:
        return False
    try:
        from pywebpush import webpush
        webpush(subscription_info={'endpoint': subscription.endpoint, 'keys': {'p256dh': subscription.p256dh, 'auth': subscription.auth}}, data={'title': title, 'body': body, 'url': url, 'tag': tag}, vapid_private_key=settings.PUSH_VAPID_PRIVATE_KEY, vapid_claims={'sub': settings.PUSH_VAPID_SUBJECT})
        return True
    except Exception as exc:
        if getattr(exc, 'response', None) is not None and getattr(exc.response, 'status_code', 0) in (404, 410):
            subscription.is_active = False
            subscription.save(update_fields=['is_active'])
        return False


def _reminder_for_profile(profile):
    from core.models import PushSubscription, Transaction
    review_count = Transaction.objects.filter(profile=profile, classification_status__in=('pending', 'needs_review')).count()
    if not review_count:
        return 0
    body = f'{review_count} transaction' + (' needs' if review_count == 1 else 's need') + ' your review before your tax estimate can be finalized.'
    return sum(int(_send_push(s, 'Transactions need review', body, '/transactions.html?filter=needs_review', 'transactions-review')) for s in PushSubscription.objects.filter(profile=profile, is_active=True))

@shared_task
def process_transaction_event(profile_id: int, transaction_data: dict):
    from osv.engine import compute_osv
    profile = TaxpayerProfile.objects.get(id=profile_id)
    # 1. Save transaction to DB (omitted for brevity)
    # 2. Compute updated OSV
    osv = compute_osv(profile)
    # 3. Save OSV snapshot
    OSVSnapshot.objects.create(profile=profile, **osv,
        trigger_event=transaction_data.get('transaction_type', 'unknown'))
    # 4. Run CWNA to generate any new feed items
    from cwna.engine import run_cwna
    from ntog.builder import get_ntog
    new_items = run_cwna(profile, osv, get_ntog())
    for item in new_items:
        FeedItem.objects.update_or_create(
            profile=profile,
            tax_type=item['tax_type'],
            deadline=item['deadline'],
            defaults={k: v for k, v in item.items() if k not in ['tax_type','deadline']}
        )

@shared_task
def daily_mono_sync():
    from banking.mono import get_transactions
    linked_profiles = TaxpayerProfile.objects.exclude(mono_account_id=None)
    for profile in linked_profiles:
        today = date.today().isoformat()
        yesterday = (date.today() - timedelta(days=1)).isoformat()
        transactions = get_transactions(profile.mono_account_id, yesterday, today)
        for txn in transactions:
            process_transaction_event.delay(profile.id, txn)

@shared_task
def weekly_osv_recompute():
    from osv.engine import compute_osv
    for profile in TaxpayerProfile.objects.all():
        osv = compute_osv(profile)         
        OSVSnapshot.objects.create(profile=profile, **osv, trigger_event='weekly_recompute')


@shared_task
def send_due_reminders():
    """Send one daily push reminder per active device for outstanding reviews."""
    total = sum(_reminder_for_profile(p) for p in TaxpayerProfile.objects.all().iterator())
    return {'sent': total, 'ran_at': timezone.now().isoformat()}
