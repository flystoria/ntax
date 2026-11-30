# All monetary values in Nigerian Naira (₦)
# All rates as decimals (e.g., 7.5% = 0.075)

# VAT
VAT_REGISTRATION_THRESHOLD = 50_000_000      # ₦50M annual turnover
VAT_STANDARD_RATE = 0.075                    # 7.5%
VAT_ZERO_RATE = 0.0                          # exempt/zero-rated
VAT_FILING_DEADLINE_DAY = 21                 # 21st of following month
VAT_LATE_PENALTY_RATE = 0.10                 # 10% of tax due
VAT_LATE_PENALTY_MONTHLY = 50_000            # ₦50,000 per month of default

# CIT
CIT_SMALL_TURNOVER_THRESHOLD = 100_000_000  # ₦100M
CIT_SMALL_ASSET_THRESHOLD = 250_000_000     # ₦250M fixed assets
CIT_SMALL_RATE = 0.0                         # 0% — small company
CIT_MEDIUM_RATE = 0.20                       # 20% turnover ₦100M–₦1B
CIT_LARGE_RATE = 0.30                        # 30% above ₦1B
CIT_DEVELOPMENT_LEVY = 0.04                  # 4% (not for small co.)
CIT_FILING_MONTHS_AFTER_YEAR_END = 6
CIT_LATE_PENALTY_RATE = 0.10

# PAYE — progressive bands (annual income, rate)
PAYE_EXEMPT_THRESHOLD = 800_000              # ₦800K/yr minimum wage
PAYE_BANDS = [
    (800_000,    2_200_000, 0.15),   # ₦800K–₦3M: 15%
    (3_000_000,  9_000_000, 0.18),   # ₦3M–₦12M: 18%
    (12_000_000, 13_000_000, 0.21),  # ₦12M–₦25M: 21%
    (25_000_000, 25_000_000, 0.23),  # ₦25M–₦50M: 23%
    (50_000_000, float('inf'), 0.25),# above ₦50M: 25%
]
PAYE_FILING_DEADLINE_DAY = 10                # 10th of following month
PAYE_LATE_PENALTY_RATE = 0.10 

# Stamp Duty
STAMP_DUTY_TRIGGER = 10_000                  # ₦10,000 per transfer
STAMP_DUTY_AMOUNT = 50                        # ₦50 flat
STAMP_DUTY_EFFECTIVE_DATE = '2026-01-01'     # sender-borne from this date

# Relief caps
RENT_RELIEF_RATE = 0.20                      # 20% of annual rent
RENT_RELIEF_CAP = 500_000                    # ₦500K cap
NEW_HIRE_BONUS_RATE = 0.50                   # 50% additional deduction
NEW_HIRE_MIN_TENURE_YEARS = 3
COMPENSATION_EXEMPT_CAP = 50_000_000         # ₦50M
AGR_HOLIDAY_YEARS = 5
STARTUP_CGT_MIN_HOLD_MONTHS = 24

# Prospect Theory parameters (Kahneman & Tversky 1979)
PT_ALPHA = 0.88
PT_BETA = 0.88
PT_LAMBDA = 2.25                              # loss aversion coefficient
