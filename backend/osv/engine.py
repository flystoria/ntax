import numpy as np
from datetime import datetime, date
from ntog.constants import *
from ntog.builder import get_ntog

def compute_vat_liability(profile, t: datetime) -> float:
    if not profile.is_vat_registered:
        return 0.0
    from core.models import Transaction
    sales = Transaction.objects.filter(
        profile=profile,
        transaction_type='sale',
        timestamp__year=t.year,
        timestamp__month=t.month
    )
    return float(sum(tx.vat_amount for tx in sales))

def compute_cit_liability(profile) -> float:
    turnover = float(profile.annual_turnover_estimate)
    assets = float(profile.total_fixed_assets)
    is_prof = profile.is_professional_services
    
    if turnover <= CIT_SMALL_TURNOVER_THRESHOLD and assets <= CIT_SMALL_ASSET_THRESHOLD and not is_prof:
        rate = CIT_SMALL_RATE
    elif turnover <= 1_000_000_000:
        rate = CIT_MEDIUM_RATE
    else:
        rate = CIT_LARGE_RATE
    return turnover * rate

def compute_stamp_duty_accumulated(profile, t: datetime) -> float:
    from core.models import Transaction
    transfers = Transaction.objects.filter(
        profile=profile,
        transaction_type='transfer_out',
        amount__gte=STAMP_DUTY_TRIGGER,
        timestamp__year=t.year,
        timestamp__month=t.month
    )
    return float(len(transfers) * STAMP_DUTY_AMOUNT)

def compute_compliance_threshold_vector(profile) -> np.ndarray:
    # Set default standard thresholds for VAT, CIT, PAYE, Stamp Duty, and Proximity
    return np.array([50000.0, 100000.0, 20000.0, 500.0, 0.5])

def compute_osv(profile, as_of: datetime = None) -> dict:
    """
    Computes the Obligation State Vector for a taxpayer profile.
    Returns dict with all OSV components and the CRS.
    """
    t = as_of or datetime.now()

    # Component 1: VAT liability
    vat = compute_vat_liability(profile, t)

    # Component 2: CIT liability (annual estimate)
    cit = compute_cit_liability(profile)

    # Component 3: PAYE liability (current month)
    paye = compute_paye_liability(profile, t)

    # Component 4: Stamp Duty accumulated this month
    stamp = compute_stamp_duty_accumulated(profile, t)

    # Component 5: Deadline proximity score (nearest deadline across all obligations)
    d_score = compute_deadline_proximity(profile, t)

    osv = np.array([float(vat), float(cit), float(paye), float(stamp), d_score])

    # CRS = Euclidean norm of normalised OSV
    ctv = compute_compliance_threshold_vector(profile)
    crs = float(np.linalg.norm(osv - ctv) / (np.linalg.norm(ctv) + 1e-9))

    return {
        'vat_liability': vat,
        'cit_liability': cit,
        'paye_liability': paye,
        'stamp_duty_accumulated': stamp,
        'deadline_proximity_score': d_score,
        'compliance_risk_score': min(crs, 1.0),
        'computed_at': t.isoformat()     
    }

def compute_paye_liability(profile, t: datetime) -> float:
    """Progressive PAYE computation using NTA 2025 bands."""
    if profile.taxpayer_type == 'limited_company':
        return 0.0  # CIT, not PAYE
    annual_income = float(profile.annual_turnover_estimate)
    if annual_income <= PAYE_EXEMPT_THRESHOLD:
        return 0.0
    tax = 0.0
    remaining = annual_income
    for band_start, band_size, rate in PAYE_BANDS:
        if remaining <= band_start:
            break
        taxable_in_band = min(remaining - band_start, band_size)
        tax += taxable_in_band * rate
    return tax / 12  # monthly PAYE

def compute_deadline_proximity(profile, t: datetime) -> float:
    """
    Returns score 0.0–1.0 where 1.0 = deadline is today or overdue.
    Uses the nearest upcoming deadline across all active obligations.
    """
    deadlines = []
    # VAT: 21st of following month
    if profile.is_vat_registered:
        vat_dl = date(t.year, t.month % 12 + 1, VAT_FILING_DEADLINE_DAY)
        deadlines.append(vat_dl)
    # PAYE: 10th of following month
    if profile.employee_count > 0:
        paye_dl = date(t.year, t.month % 12 + 1, PAYE_FILING_DEADLINE_DAY)
        deadlines.append(paye_dl)
    if not deadlines:
        return 0.0
    nearest = min(deadlines)
    days_until = (nearest - t.date()).days
    filing_period = 30  # approximate days in filing period
    proximity = 1.0 - max(days_until, 0) / filing_period
    return min(max(proximity, 0.0), 1.0)
