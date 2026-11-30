from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from core.views import (
    RegisterView, ProfileView, OSVView, FeedView, FeedReadView, ReliefView,
    ObligationsView, TransactionView, MicroTaxView, BankingLinkView,
    BankingUnlinkView, BankingSyncView, MonoWebhookView,
    TransactionClassificationView, NeedsReviewView, RuleSourcesView, RuleGraphView,
    RefundView, BatchClassifyView, WhatsAppWebhookView,
    PushVapidKeyView, PushSubscriptionView,
    DailyReminderJobView,
    TelemetryEventView, TelemetrySummaryView,
)

urlpatterns = [
    # Auth
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # Profile
    path('profile/', ProfileView.as_view(), name='profile'),
    
    # OSV & Graph Node Queries
    path('osv/', OSVView.as_view(), name='osv'),
    path('obligations/', ObligationsView.as_view(), name='obligations'),
    
    # Feed Alerts
    path('feed/', FeedView.as_view(), name='feed'),
    path('feed/<int:pk>/read/', FeedReadView.as_view(), name='feed_read'),
    
    # Relief Finder
    path('reliefs/', ReliefView.as_view(), name='reliefs'),
    
    # Transactions
    path('transactions/', TransactionView.as_view(), name='transactions'),
    path('transactions/manual/', TransactionView.as_view(), name='transactions_manual'),
    path('transactions/review/', NeedsReviewView.as_view(), name='transactions_review'),
    path('transactions/<int:pk>/classification/', TransactionClassificationView.as_view(), name='transaction_classification'),
    path('rule-sources/', RuleSourcesView.as_view(), name='rule_sources'),
    path('rule-graph/', RuleGraphView.as_view(), name='rule_graph'),
    path('microtax/', MicroTaxView.as_view(), name='microtax'),
    
    path('refunds/', RefundView.as_view(), name='refunds'),
    path('transactions/batch-classify/', BatchClassifyView.as_view(), name='batch_classify'),
    
    # Open Banking Integration
    path('banking/link/', BankingLinkView.as_view(), name='banking_link'),
    path('banking/unlink/', BankingUnlinkView.as_view(), name='banking_unlink'),
    path('banking/sync/', BankingSyncView.as_view(), name='banking_sync'),
    path('webhooks/mono/', MonoWebhookView.as_view(), name='webhooks_mono'),
    path('webhooks/whatsapp/', WhatsAppWebhookView.as_view(), name='webhooks_whatsapp'),
    path('push/vapid-public-key/', PushVapidKeyView.as_view(), name='push_vapid_public_key'),
    path('push/subscription/', PushSubscriptionView.as_view(), name='push_subscription'),
    path('jobs/daily-reminders/', DailyReminderJobView.as_view(), name='daily_reminders'),
    path('telemetry/events/', TelemetryEventView.as_view(), name='telemetry_events'),
    path('telemetry/summary/', TelemetrySummaryView.as_view(), name='telemetry_summary'),
]

