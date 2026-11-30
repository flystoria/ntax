import math
from ntog.constants import PT_ALPHA, PT_BETA, PT_LAMBDA
from datetime import datetime, date

def get_nearest_deadline(obligation, t):
    # Dummy logic 
    from datetime import timedelta
    return t.date() + timedelta(days=15)

def project_penalty(obligation, osv, days_left):
    # Dummy logic 
    return 50000.0

def get_title(urgency, obligation):
    return f"{obligation.label} Due"

def run_cwna(profile, osv: dict, ntog) -> list:
    """
    Runs the Consequence-Weighted Notification Algorithm.
    Returns an ordered list of FeedItem dicts, sorted by NS descending.
    """
    t = datetime.now()
    notifications = []

    # Evaluate each active obligation
    from ntog.queries import get_active_obligations
    active_obligations = get_active_obligations(profile, t)

    for obligation in active_obligations:
        deadline = get_nearest_deadline(obligation, t)
        days_left = (deadline - t.date()).days if deadline else 30
        penalty = project_penalty(obligation, osv, days_left)

        # Notification Score — Prospect Theory weighted
        ns = PT_LAMBDA * (penalty ** PT_BETA) * (1 / max(days_left, 1) ** PT_ALPHA)
        ns_normalised = min(ns / 1_000_000, 1.0)  # normalise to [0, 1]

        urgency = classify_urgency(ns_normalised)
        message = generate_message(urgency, obligation, penalty, deadline, days_left)

        notifications.append({
            'tax_type': obligation.node_id,
            'urgency': urgency,
            'title': get_title(urgency, obligation),
            'message': message,
            'penalty_amount': penalty,
            'deadline': deadline,
            'notification_score': ns_normalised
        })

    # Sort by NS descending — most critical first
    return sorted(notifications, key=lambda x: x['notification_score'], reverse=True)

def classify_urgency(ns: float) -> str:
    if ns < 0.3:   return 'informational'
    if ns < 0.7:   return 'warning'
    return 'critical'

def generate_message(urgency, obligation, penalty, deadline, days_left) -> str:
    name = obligation.label
    deadline_str = deadline.strftime('%d %B %Y') if deadline else 'upcoming'
    if urgency == 'informational':
        return (f'Your {name} filing is due in {days_left} days ({deadline_str}). '
                f'Estimated liability: ₦{penalty:,.2f}.')
    elif urgency == 'warning':
        return (f'You risk a ₦{penalty:,.2f} penalty if your {name} is not filed '
                f'by {deadline_str}. Act now to avoid this charge.')
    else:
        return (f'URGENT: A ₦{penalty:,.2f} penalty is accruing on your {name} account. '
                f'Deadline: {deadline_str}. Every day of further delay increases this amount.')
