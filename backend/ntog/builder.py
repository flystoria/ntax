from ntog.engine import NTOG, NTOGNode, NTOGEdge
from ntog.constants import *

def build_nta2025_graph() -> NTOG:
    g = NTOG()

    # Legal provenance is carried on graph nodes so every UI explanation can
    # point back to an enacted section instead of an unexplained constant.
    vat_source = ['NTA25-VAT-143-147']

    # ── THRESHOLD NODES ──────────────────────────────────────────
    g.add_node(NTOGNode('T_VAT_REG', 'N_T', 'VAT Registration Threshold',
        {'threshold_value': VAT_REGISTRATION_THRESHOLD, 'unit': 'annual_turnover',
         'source_refs': ['NTA25-DEFINITIONS-201']}))
    g.add_node(NTOGNode('T_CIT_SMALL', 'N_T', 'CIT Small Company Threshold',
        {'turnover': CIT_SMALL_TURNOVER_THRESHOLD, 'assets': CIT_SMALL_ASSET_THRESHOLD,
         'source_refs': ['NTA25-CIT-56']}))
    g.add_node(NTOGNode('T_PAYE_FREE', 'N_T', 'PAYE Exempt Threshold',
        {'threshold_value': PAYE_EXEMPT_THRESHOLD, 'unit': 'annual_income',
         'source_refs': ['NTA25-PIT-58']}))
    g.add_node(NTOGNode('T_STAMP', 'N_T', 'Stamp Duty Trigger',
        {'threshold_value': STAMP_DUTY_TRIGGER, 'unit': 'per_transfer',
         'source_refs': ['NTA25-STAMP-123-126']}))

    # ── OBLIGATION NODES ─────────────────────────────────────────
    g.add_node(NTOGNode('O_VAT', 'N_O', 'VAT Obligation',
        {'rate': VAT_STANDARD_RATE, 'filing_day': VAT_FILING_DEADLINE_DAY,
         'source_refs': vat_source}))
    g.add_node(NTOGNode('O_CIT', 'N_O', 'CIT Obligation',
        {'rates': {'small': CIT_SMALL_RATE, 'medium': CIT_MEDIUM_RATE, 'large': CIT_LARGE_RATE},
         'source_refs': ['NTA25-CIT-56']}))
    g.add_node(NTOGNode('O_PAYE', 'N_O', 'PAYE Obligation',
        {'bands': PAYE_BANDS, 'filing_day': PAYE_FILING_DEADLINE_DAY,
         'source_refs': ['NTA25-PIT-58']}))
    g.add_node(NTOGNode('O_STAMP', 'N_O', 'Stamp Duty Obligation',
        {'amount': STAMP_DUTY_AMOUNT, 'trigger': STAMP_DUTY_TRIGGER,
         'source_refs': ['NTA25-STAMP-123-126']}))

    # Decision nodes used by Rule-Based Transaction Classification (RBC).
    # They deliberately express candidates/reviews, not final legal advice.
    g.add_node(NTOGNode('D_RBC_SUPPLY', 'N_D', 'Is this consideration for a supply?',
        {'rule_id': 'RBC-STRUCT-SUPPLY-CANDIDATE', 'source_refs': ['NTA25-VAT-143-147']}))
    g.add_node(NTOGNode('D_RBC_INVOICE', 'N_D', 'Is a compliant VAT invoice present?',
        {'rule_id': 'RBC-STRUCT-INVOICE-EVIDENCE', 'source_refs': ['NTA25-VAT-152']}))
    g.add_node(NTOGNode('D_RBC_REVIEW', 'N_D', 'Needs human review',
        {'rule_id': 'RBC-DEFAULT-UNKNOWN', 'source_refs': ['JRBA25-46-47']}))

    # ── STATE NODES ──────────────────────────────────────────────
    for state in ['UNREGISTERED', 'THRESHOLD_APPROACHING', 'OBLIGATION_ACTIVE',
                  'AT_RISK', 'PENALTY_ACCRUING', 'COMPLIANT', 'EXEMPT']:
        g.add_node(NTOGNode(f'S_{state}', 'N_S', state.replace('_', ' ').title()))

    # ── PENALTY NODES ────────────────────────────────────────────
    g.add_node(NTOGNode('P_VAT', 'N_P', 'VAT Penalty',
        {'base_rate': VAT_LATE_PENALTY_RATE, 'monthly_fixed': VAT_LATE_PENALTY_MONTHLY}))
    g.add_node(NTOGNode('P_CIT', 'N_P', 'CIT Penalty',
        {'base_rate': CIT_LATE_PENALTY_RATE}))
    g.add_node(NTOGNode('P_PAYE', 'N_P', 'PAYE Penalty',
        {'base_rate': PAYE_LATE_PENALTY_RATE}))

    # ── RELIEF NODES ─────────────────────────────────────────────
    g.add_node(NTOGNode('R_RENT', 'N_R', 'Rent Relief',
        {'rate': RENT_RELIEF_RATE, 'cap': RENT_RELIEF_CAP,
         'source_refs': ['NTA25-PIT-30-32'],
         'documentation': ['Annual rent receipts', 'Tenancy agreement'],
         'claim_via': 'Annual PIT return to SIRS'}))
    g.add_node(NTOGNode('R_PENSION', 'N_R', 'Pension Relief',
        {'rate': 1.0, 'cap': None,
         'documentation': ['PRA pension statement'],
         'claim_via': 'Annual PIT return'}))
    g.add_node(NTOGNode('R_SMALL_CO', 'N_R', 'Small Company CIT Exemption',
        {'rate': 1.0, 'applies_to': ['CIT', 'CGT', 'DEV_LEVY'],
         'exclusions': ['professional_services'],
         'documentation': ['Audited accounts', 'CAC certificate'],
         'claim_via': 'Annual CIT return to NRS'}))
    g.add_node(NTOGNode('R_NEW_HIRE', 'N_R', 'New Hire Relief',
        {'bonus_rate': NEW_HIRE_BONUS_RATE, 'min_tenure_years': NEW_HIRE_MIN_TENURE_YEARS,
         'documentation': ['Employment contracts', 'Payroll records'],
         'claim_via': 'Annual CIT return'}))
    g.add_node(NTOGNode('R_COMP_EXEMPT', 'N_R', 'Compensation Exemption',
        {'cap': COMPENSATION_EXEMPT_CAP,
         'documentation': ['Redundancy/termination letter', 'Settlement agreement'],
         'claim_via': 'PIT return'}))
    g.add_node(NTOGNode('R_AGR_HOLIDAY', 'N_R', 'Agricultural Tax Holiday',
        {'years': AGR_HOLIDAY_YEARS,
         'documentation': ['Business registration', 'NAFDAC/sector cert'],
         'claim_via': 'NRS application'}))
    g.add_node(NTOGNode('R_STARTUP_CGT', 'N_R', 'Startup CGT Exemption',
        {'min_hold_months': STARTUP_CGT_MIN_HOLD_MONTHS,
         'documentation': ['NRS startup label certificate', 'Investment records'],
         'claim_via': 'CGT return'}))
    g.add_node(NTOGNode('R_MORTGAGE', 'N_R', 'Mortgage Interest Relief',
        {'rate': 1.0, 'cap': None,
         'documentation': ['Mortgage statement', 'Property ownership docs'],
         'claim_via': 'Annual PIT return'}))

    # ── EDGES: triggers ──────────────────────────────────────────
    g.add_edge(NTOGEdge('T_VAT_REG', 'O_VAT', 'triggers',
        weight=VAT_REGISTRATION_THRESHOLD))
    g.add_edge(NTOGEdge('T_CIT_SMALL', 'O_CIT', 'triggers'))
    g.add_edge(NTOGEdge('T_PAYE_FREE', 'O_PAYE', 'triggers',
        weight=PAYE_EXEMPT_THRESHOLD))
    g.add_edge(NTOGEdge('T_STAMP', 'O_STAMP', 'triggers',
        weight=STAMP_DUTY_TRIGGER))
    g.add_edge(NTOGEdge('D_RBC_SUPPLY', 'O_VAT', 'triggers',
        metadata={'rule_id': 'NTA25-VAT-143-147'}))
    g.add_edge(NTOGEdge('D_RBC_INVOICE', 'O_VAT', 'requires',
        metadata={'rule_id': 'NTA25-VAT-152'}))
    g.add_edge(NTOGEdge('D_RBC_REVIEW', 'D_RBC_SUPPLY', 'transitions',
        metadata={'rule_id': 'RBC-DEFAULT-UNKNOWN'}))

    # ── EDGES: computes (obligation → penalty) ───────────────────
    g.add_edge(NTOGEdge('O_VAT', 'P_VAT', 'computes'))
    g.add_edge(NTOGEdge('O_CIT', 'P_CIT', 'computes'))
    g.add_edge(NTOGEdge('O_PAYE', 'P_PAYE', 'computes'))

    # ── EDGES: qualifies (state → relief) ───────────────────────
    g.add_edge(NTOGEdge('S_OBLIGATION_ACTIVE', 'R_RENT', 'qualifies'))
    g.add_edge(NTOGEdge('S_OBLIGATION_ACTIVE', 'R_PENSION', 'qualifies'))
    g.add_edge(NTOGEdge('S_OBLIGATION_ACTIVE', 'R_SMALL_CO', 'qualifies'))
    g.add_edge(NTOGEdge('S_OBLIGATION_ACTIVE', 'R_NEW_HIRE', 'qualifies'))
    g.add_edge(NTOGEdge('S_OBLIGATION_ACTIVE', 'R_MORTGAGE', 'qualifies'))
    g.add_edge(NTOGEdge('S_EXEMPT', 'R_AGR_HOLIDAY', 'qualifies'))
    g.add_edge(NTOGEdge('S_OBLIGATION_ACTIVE', 'R_STARTUP_CGT', 'qualifies'))

    # ── EDGES: exempts ───────────────────────────────────────────
    g.add_edge(NTOGEdge('R_SMALL_CO', 'O_CIT', 'exempts'))
    g.add_edge(NTOGEdge('R_AGR_HOLIDAY', 'O_CIT', 'exempts'))

    return g

# Singleton — build once at startup
_NTOG_INSTANCE = None
def get_ntog() -> NTOG:
    global _NTOG_INSTANCE
    if _NTOG_INSTANCE is None:
        _NTOG_INSTANCE = build_nta2025_graph()
    return _NTOG_INSTANCE
