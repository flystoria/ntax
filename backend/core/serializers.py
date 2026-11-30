from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.validators import MinValueValidator
from decimal import Decimal
from core.models import (
    TaxpayerProfile, OSVSnapshot, Transaction, FeedItem, ReliefRecord,
    ClassificationResult, TaxRuleSource,
)

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email')

class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=12, trim_whitespace=False)
    taxpayer_type = serializers.ChoiceField(
        choices=[('individual', 'Individual'), ('sole_trader', 'Sole Trader'),
                 ('limited_company', 'Limited Company'), ('partnership', 'Partnership')],
        write_only=True
    )

    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'taxpayer_type', 'first_name')

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value.lower()

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        password = validated_data.pop('password')
        taxpayer_type = validated_data.pop('taxpayer_type')
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.save()
        # Create corresponding profile
        TaxpayerProfile.objects.create(user=user, taxpayer_type=taxpayer_type)
        return user

class TaxpayerProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    name = serializers.CharField(source='user.first_name', read_only=True)

    class Meta:
        model = TaxpayerProfile
        fields = (
            'id', 'username', 'email', 'name', 'taxpayer_type', 'sector', 
            'is_professional_services', 'annual_turnover_estimate', 
            'total_fixed_assets', 'employee_count', 'is_vat_registered', 
            'is_agricultural', 'annual_rent', 'has_pension', 
            'pension_contribution_annual', 'mono_account_id', 
            'mono_linked_at', 'tin', 'state_of_residence'
        )
        read_only_fields = ('id', 'mono_account_id', 'mono_linked_at')

class OSVSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = OSVSnapshot
        fields = '__all__'

class TransactionSerializer(serializers.ModelSerializer):
    latest_classification = serializers.SerializerMethodField()

    def get_latest_classification(self, obj):
        result = obj.classification_results.first()
        return ClassificationResultSerializer(result).data if result else None

    class Meta:
        model = Transaction
        fields = (
            'id', 'profile', 'transaction_type', 'amount', 'timestamp',
            'description', 'counterparty', 'is_vat_applicable', 'vat_amount',
            'stamp_duty_charged', 'source', 'mono_transaction_id',
            'classification_status', 'classification_label',
            'classification_confidence', 'classification_reason',
            'classification_rule_ids', 'classified_at', 'classifier_version',
            'latest_classification',
        )
        read_only_fields = (
            'id', 'profile', 'stamp_duty_charged', 'vat_amount',
            'source', 'mono_transaction_id',
            'classification_status', 'classification_label',
            'classification_confidence', 'classification_reason',
            'classification_rule_ids', 'classified_at', 'classifier_version',
            'latest_classification',
        )

    def validate_amount(self, value):
        if value <= Decimal('0'):
            raise serializers.ValidationError('Amount must be greater than zero.')
        return value

    def validate_description(self, value):
        if len(value) > 5000:
            raise serializers.ValidationError('Description is too long.')
        return value

class ClassificationResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassificationResult
        fields = '__all__'

class TaxRuleSourceSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxRuleSource
        fields = '__all__'

class FeedItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = FeedItem
        fields = '__all__'

class ReliefRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReliefRecord
        fields = '__all__'
