from django.db import models
from django.contrib.auth.models import User

class TaxpayerProfile(models.Model): 
    user = models.OneToOneField(User, on_delete=models.CASCADE) 
    taxpayer_type = models.CharField(max_length=20, 
        choices=[('individual','Individual'),('sole_trader','Sole Trader'), 
                 ('limited_company','Limited Company'),('partnership','Partnership')]) 
    sector = models.CharField(max_length=100, blank=True) 
    is_professional_services = models.BooleanField(default=False) 
    annual_turnover_estimate = models.DecimalField(max_digits=15, decimal_places=2, default=0) 
    total_fixed_assets = models.DecimalField(max_digits=15, decimal_places=2, default=0) 
    employee_count = models.IntegerField(default=0) 
    is_vat_registered = models.BooleanField(default=False) 
    is_agricultural = models.BooleanField(default=False) 
    annual_rent = models.DecimalField(max_digits=12, decimal_places=2, default=0) 
    has_pension = models.BooleanField(default=False) 
    pension_contribution_annual = models.DecimalField(max_digits=12, decimal_places=2, default=0) 
    mono_account_id = models.CharField(max_length=200, blank=True, null=True) 
    mono_linked_at = models.DateTimeField(null=True, blank=True) 
    tin = models.CharField(max_length=20, blank=True) 
    state_of_residence = models.CharField(max_length=50, default='', blank=True) 
    created_at = models.DateTimeField(auto_now_add=True) 
    updated_at = models.DateTimeField(auto_now=True) 

class OSVSnapshot(models.Model): 
    profile = models.ForeignKey(TaxpayerProfile, on_delete=models.CASCADE, 
                                related_name='osv_snapshots') 
    timestamp = models.DateTimeField(auto_now_add=True) 
    vat_liability = models.DecimalField(max_digits=15, decimal_places=2, default=0) 
    cit_liability = models.DecimalField(max_digits=15, decimal_places=2, default=0) 
    paye_liability = models.DecimalField(max_digits=15, decimal_places=2, default=0) 
    stamp_duty_accumulated = models.DecimalField(max_digits=12, decimal_places=2, default=0) 
    deadline_proximity_score = models.FloatField(default=0.0)  # 0.0–1.0 
    compliance_risk_score = models.FloatField(default=0.0)     # CRS     
    trigger_event = models.CharField(max_length=100, blank=True) 

class Transaction(models.Model): 
    profile = models.ForeignKey(TaxpayerProfile, on_delete=models.CASCADE, 
                                related_name='transactions') 
    transaction_type = models.CharField(max_length=30, 
        choices=[('sale','Sale'),('purchase','Purchase'),('payroll','Payroll'), 
                 ('transfer_out','Transfer Out'),('transfer_in','Transfer In'), 
                 ('bank_fee','Bank Fee')]) 
    amount = models.DecimalField(max_digits=15, decimal_places=2) 
    timestamp = models.DateTimeField() 
    description = models.TextField(blank=True) 
    counterparty = models.CharField(max_length=200, blank=True) 
    is_vat_applicable = models.BooleanField(default=True) 
    vat_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0) 
    stamp_duty_charged = models.DecimalField(max_digits=8, decimal_places=2, default=0) 
    source = models.CharField(max_length=20, choices=[('mono','Mono'),('manual','Manual')]) 
    mono_transaction_id = models.CharField(max_length=200, blank=True, null=True) 
    classification_status = models.CharField(max_length=20, choices=[
        ('pending', 'Pending'), ('classified', 'Classified'), ('needs_review', 'Needs review')
    ], default='pending')
    classification_label = models.CharField(max_length=30, choices=[
        ('taxable', 'Taxable'), ('exempt', 'Exempt'), ('zero_rated', 'Zero rated'),
        ('non_taxable', 'Non-taxable'), ('unknown', 'Unknown')
    ], default='unknown')
    classification_confidence = models.DecimalField(max_digits=5, decimal_places=4, default=0)
    classification_reason = models.TextField(blank=True)
    classification_rule_ids = models.JSONField(default=list)
    classified_at = models.DateTimeField(null=True, blank=True)
    classifier_version = models.CharField(max_length=30, blank=True)

class FeedItem(models.Model): 
    profile = models.ForeignKey(TaxpayerProfile, on_delete=models.CASCADE, 
                                related_name='feed_items') 
    created_at = models.DateTimeField(auto_now_add=True) 
    urgency = models.CharField(max_length=15, 
        choices=[('informational','Informational'),('warning','Warning'), 
                 ('critical','Critical')]) 
    tax_type = models.CharField(max_length=20) 
    title = models.CharField(max_length=200) 
    message = models.TextField() 
    penalty_amount = models.DecimalField(max_digits=15, decimal_places=2, null=True) 
    deadline = models.DateField(null=True) 
    notification_score = models.FloatField(default=0.0)  # NS from CWNA 
    is_read = models.BooleanField(default=False) 

class ReliefRecord(models.Model): 
    profile = models.ForeignKey(TaxpayerProfile, on_delete=models.CASCADE, 
                                related_name='relief_records') 
    relief_node_id = models.CharField(max_length=50)   # e.g. 'R_RENT' 
    relief_name = models.CharField(max_length=100) 
    estimated_saving = models.DecimalField(max_digits=15, decimal_places=2)     
    documentation_required = models.JSONField(default=list) 
    how_to_claim = models.TextField() 
    is_eligible = models.BooleanField(default=True) 
    eligibility_note = models.TextField(blank=True) 
    identified_at = models.DateTimeField(auto_now_add=True) 

class TaxRuleSource(models.Model):
    """A traceable legal source used by the deterministic rule graph."""
    code = models.CharField(max_length=80, unique=True)
    instrument = models.CharField(max_length=200)
    section = models.CharField(max_length=80)
    title = models.CharField(max_length=250)
    source_file = models.CharField(max_length=300)
    source_page = models.PositiveIntegerField(null=True, blank=True)
    effective_from = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ['instrument', 'section', 'code']

class ClassificationResult(models.Model):
    """Audit record for every classifier decision."""
    transaction = models.ForeignKey(Transaction, on_delete=models.CASCADE, related_name='classification_results')
    label = models.CharField(max_length=30)
    confidence = models.DecimalField(max_digits=5, decimal_places=4)
    tax_types = models.JSONField(default=list)
    reasons = models.JSONField(default=list)
    rule_ids = models.JSONField(default=list)
    feature_snapshot = models.JSONField(default=dict)
    engine_version = models.CharField(max_length=30)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class WhatsAppWebhookEvent(models.Model):
    """Raw, idempotent audit record for Meta WhatsApp webhook deliveries."""
    event_id = models.CharField(max_length=255, unique=True)
    event_type = models.CharField(max_length=80, blank=True)
    message_id = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=40, blank=True)
    phone_number_id = models.CharField(max_length=80, blank=True)
    sender_number = models.CharField(max_length=40, blank=True)
    payload = models.JSONField(default=dict)
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-received_at']


class PushSubscription(models.Model):
    """A browser Push API subscription used for remote phone notifications."""
    profile = models.ForeignKey(TaxpayerProfile, on_delete=models.CASCADE, related_name='push_subscriptions')
    endpoint = models.URLField(max_length=1200, unique=True)
    p256dh = models.TextField()
    auth = models.TextField()
    user_agent = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-last_seen_at']




class TelemetryEvent(models.Model):
    """Small, non-sensitive usage record used for system-level reporting."""
    profile = models.ForeignKey(
        TaxpayerProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='telemetry_events',
    )
    event_name = models.CharField(max_length=80)
    feature = models.CharField(max_length=80, blank=True)
    method = models.CharField(max_length=10, blank=True)
    path = models.CharField(max_length=200, blank=True)
    status_code = models.PositiveIntegerField(null=True, blank=True)
    duration_ms = models.PositiveIntegerField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['event_name', 'created_at']),
            models.Index(fields=['feature', 'created_at']),
            models.Index(fields=['profile', 'created_at']),
        ]
