"""Deterministic transaction classification for the NTAX rule engine.

The classifier is deliberately conservative. It returns ``unknown`` and asks
for review when the transaction does not contain enough evidence. It does not
pretend that a bank narration alone proves a legal tax treatment.
"""

import re
from dataclasses import dataclass, asdict
from decimal import Decimal
from typing import Iterable

CLASSIFIER_VERSION = 'nta25-rbc-0.1.0'


@dataclass(frozen=True)
class ClassificationDecision:
    label: str
    confidence: Decimal
    tax_types: list[str]
    reasons: list[str]
    rule_ids: list[str]
    feature_snapshot: dict

    @property
    def engine_version(self):
        return CLASSIFIER_VERSION

    def as_dict(self):
        return asdict(self)


def _text(transaction) -> str:
    return ' '.join([
        transaction.description or '',
        transaction.counterparty or '',
        transaction.transaction_type or '',
    ]).lower().strip()


def _normalized_text(transaction) -> str:
    """Normalize bank narration differences without inventing meaning."""
    return re.sub(r'\s+', ' ', re.sub(r'[|*_./\\-]+', ' ', _text(transaction))).strip()


def _personal_signal(text: str) -> str | None:
    """Return a high-confidence personal/non-taxable activity group."""
    groups = {
        'phone-service': (
            r'\bairtime\b', r'\brecharge\b', r'\btop ?up\b', r'\bvt u\b',
            r'\bmobile data\b', r'\bdata bundle\b', r'\binternet bundle\b',
            r'\bdata subscription\b',
            r'\b\d+\s*(?:gb|mb)\b.*\b(?:airtel|mtn|glo|9mobile|etisalat)\b',
            r'\b(?:airtel|mtn|glo|9mobile|etisalat)\b.*\b(?:data|airtime|recharge)\b',
            r'\b(?:daily|weekly|monthly|2 day|2-day) plan\b',
        ),
        'wallet-savings': (
            r'\bowealth\b', r'\bauto save\b', r'\bautosave\b',
            r'\bsavings?\b.*\b(?:withdraw|transfer|wallet|balance)\b',
            r'\b(?:cowrywise|piggyvest|kuda|opay|palmpay|carbon)\b.*\b(?:save|savings|flex|vault|withdraw)\b',
            r'\b(?:personal|own) wallet\b',
        ),
        'cash-access': (r'\batm withdrawal\b', r'\bcash withdrawal\b', r'\bussd withdrawal\b', r'\bcash dispense\b'),
    }
    for group, patterns in groups.items():
        if any(re.search(pattern, text) for pattern in patterns):
            return group
    return None


def _keyword_hit(text: str, words: Iterable[str]) -> bool:
    return any(re.search(rf'\b{re.escape(word)}\b', text) for word in words)


def classify_transaction(transaction, profile=None) -> ClassificationDecision:
    text = _normalized_text(transaction)
    amount = Decimal(transaction.amount or 0)
    tx_type = transaction.transaction_type
    features = {
        'transaction_type': tx_type,
        'amount': str(amount),
        'source': transaction.source,
        'has_description': bool(transaction.description),
        'has_counterparty': bool(transaction.counterparty),
    }

    reasons = []
    rule_ids = []
    tax_types = []
    confidence = Decimal('0.55')

    personal_signal = _personal_signal(text)
    if personal_signal:
        reasons.append(f'High-confidence {personal_signal.replace("-", " ")} activity is not consideration for a supply.')
        rule_ids.append('RBC-PERSONAL-NON-TAXABLE')
        return ClassificationDecision('non_taxable', Decimal('0.96'), tax_types, reasons, rule_ids, features)

    # Structural rules are stronger than narration keywords.
    if tx_type in {'transfer_in', 'transfer_out'}:
        reasons.append('Bank transfer structure is not, by itself, a taxable supply.')
        rule_ids.append('RBC-STRUCT-TRANSFER-NON-SUPPLY')
        if tx_type == 'transfer_out' and amount >= Decimal('10000'):
            tax_types.append('stamp_duty')
            reasons.append('Transfer meets the configured stamp-duty review threshold.')
            rule_ids.append('NTA25-STAMP-THRESHOLD-REVIEW')
        return ClassificationDecision('non_taxable', Decimal('0.90'), tax_types, reasons, rule_ids, features)

    if tx_type == 'payroll' or _keyword_hit(text, ('salary', 'wages', 'payroll', 'staff pay')):
        tax_types.append('paye')
        reasons.append('Payroll-like structure or narration indicates an employment payment.')
        rule_ids.append('RBC-STRUCT-PAYROLL-PAYE')
        return ClassificationDecision('non_taxable', Decimal('0.88'), tax_types, reasons, rule_ids, features)

    if tx_type == 'bank_fee' or _keyword_hit(text, ('bank charge', 'bank fee', 'transfer fee', 'commission')):
        tax_types.append('vat_review')
        reasons.append('Bank or payment fees need VAT treatment review and supporting evidence.')
        rule_ids.append('RBC-KEYWORD-BANK-FEE-VAT-REVIEW')
        return ClassificationDecision('taxable', Decimal('0.76'), tax_types, reasons, rule_ids, features)

    if tx_type == 'sale':
        tax_types.append('vat')
        rule_ids.append('NTA25-VAT-143-147')
        if _keyword_hit(text, ('export', 'zero rated', 'zero-rated')):
            reasons.append('Narration suggests a zero-rated supply; verify export evidence.')
            rule_ids.append('RBC-KEYWORD-ZERO-RATED-REVIEW')
            return ClassificationDecision('zero_rated', Decimal('0.72'), tax_types, reasons, rule_ids, features)
        if _keyword_hit(text, ('donation', 'salary', 'loan', 'capital injection', 'owner draw')):
            reasons.append('Narration suggests the receipt may not be consideration for a supply.')
            rule_ids.append('RBC-KEYWORD-NON-SUPPLY-REVIEW')
            return ClassificationDecision('unknown', Decimal('0.58'), tax_types, reasons, rule_ids, features)
        reasons.append('A sale is treated as a taxable-supply candidate under the VAT graph.')
        return ClassificationDecision('taxable', Decimal('0.86'), tax_types, reasons, rule_ids, features)

    if tx_type == 'purchase':
        tax_types.append('input_vat_review')
        rule_ids.extend(['NTA25-VAT-151-155', 'RBC-STRUCT-PURCHASE-INPUT-VAT'])
        reasons.append('Purchase may contain recoverable input VAT only when a compliant VAT invoice exists.')
        return ClassificationDecision('taxable', Decimal('0.70'), tax_types, reasons, rule_ids, features)

    reasons.append('No deterministic rule had enough evidence to classify this transaction.')
    rule_ids.append('RBC-DEFAULT-UNKNOWN')
    return ClassificationDecision('unknown', Decimal('0.20'), tax_types, reasons, rule_ids, features)
