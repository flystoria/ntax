from ntog.builder import get_ntog
from ntog.constants import *

def get_active_obligations(profile, t):
    """
    Returns a list of active NTOGNode obligation objects for the profile.
    """
    g = get_ntog()
    active = []
    if profile.is_vat_registered or float(profile.annual_turnover_estimate) >= VAT_REGISTRATION_THRESHOLD:
        active.append(g.nodes['O_VAT'])
        
    if profile.taxpayer_type == 'limited_company':
        active.append(g.nodes['O_CIT'])
        
    if profile.employee_count > 0:
        active.append(g.nodes['O_PAYE'])
        
    active.append(g.nodes['O_STAMP'])
    return active
