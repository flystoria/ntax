def find_eligible_reliefs(profile, ntog) -> list:
    """
    Traverses the Relief Eligibility Subgraph (RES) of the NTOG.
    Returns list of dicts with relief details and estimated savings.
    """
    results = []
    relief_nodes = ntog.get_nodes_by_type('N_R')

    for relief_node in relief_nodes:
        eligible, note = check_eligibility(relief_node, profile)
        saving = compute_saving(relief_node, profile) if eligible else 0
        results.append({
            'relief_node_id': relief_node.node_id,
            'relief_name': relief_node.label,
            'is_eligible': eligible,
            'estimated_saving': saving,
            'documentation_required': relief_node.attributes.get('documentation', []),
            'how_to_claim': relief_node.attributes.get('claim_via', ''),
            'eligibility_note': note
        })

    return sorted(results, key=lambda x: x['estimated_saving'], reverse=True)

def check_eligibility(relief_node, profile) -> tuple:
    rid = relief_node.node_id

    if rid == 'R_RENT':
        if profile.taxpayer_type == 'individual' and profile.annual_rent > 0:
            return True, ''
        return False, 'Applicable to individual taxpayers with documented rent only'

    if rid == 'R_PENSION':
        if profile.has_pension and profile.pension_contribution_annual > 0:
            return True, ''
        return False, 'Enrol in a PRA-compliant pension scheme to qualify'

    if rid == 'R_SMALL_CO':         
        from ntog.constants import CIT_SMALL_TURNOVER_THRESHOLD, CIT_SMALL_ASSET_THRESHOLD
        if (float(profile.annual_turnover_estimate) <= CIT_SMALL_TURNOVER_THRESHOLD
                and float(profile.total_fixed_assets) <= CIT_SMALL_ASSET_THRESHOLD
                and not profile.is_professional_services):
            return True, ''
        if profile.is_professional_services:
            return False, 'Professional services firms (law, accounting, medicine) are excluded'
        return False, 'Turnover or fixed assets exceed small company thresholds'

    if rid == 'R_NEW_HIRE':
        if profile.employee_count > 0:
            return True, 'Eligible when new employees are retained for 3+ years'
        return False, 'Hire and retain employees for at least 3 years to qualify'

    if rid == 'R_AGR_HOLIDAY':
        if profile.is_agricultural:
            return True, ''
        return False, 'Applicable to agricultural businesses only'

    return True, ''  # default eligible for other reliefs

def compute_saving(relief_node, profile) -> float:
    from ntog.constants import RENT_RELIEF_RATE, RENT_RELIEF_CAP
    rid = relief_node.node_id
    if rid == 'R_RENT':
        saving = float(profile.annual_rent) * RENT_RELIEF_RATE
        return min(saving, RENT_RELIEF_CAP)
    if rid == 'R_PENSION':
        return float(profile.pension_contribution_annual)
    if rid == 'R_SMALL_CO':
        from ntog.constants import CIT_MEDIUM_RATE
        return float(profile.annual_turnover_estimate) * CIT_MEDIUM_RATE * 0.3
    return 0.0
