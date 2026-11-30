import requests, os
from datetime import datetime

MONO_BASE = 'https://api.withmono.com'
MONO_SECRET = os.environ.get('MONO_SECRET_KEY', '')
MONO_TIMEOUT = (5, 30)

def get_headers():
    return {'mono-sec-key': MONO_SECRET, 'Content-Type': 'application/json'}

def exchange_token(code: str) -> dict:
    """Exchange the Mono Connect code for an account ID."""
    if not MONO_SECRET:
        raise RuntimeError('MONO_SECRET_KEY is not configured')
    resp = requests.post(f'{MONO_BASE}/v2/accounts/auth',
        json={'code': code}, headers=get_headers(), timeout=MONO_TIMEOUT)
    resp.raise_for_status()
    return resp.json()  # contains 'id' (account_id)

def get_account_details(account_id: str) -> dict:
    resp = requests.get(f'{MONO_BASE}/v2/accounts/{account_id}',
        headers=get_headers(), timeout=MONO_TIMEOUT)
    resp.raise_for_status()
    return resp.json()

def get_transactions(account_id: str, start: str, end: str, paginate=True) -> list:
    """
    Fetch all transactions for account between start and end dates.
    start, end: 'YYYY-MM-DD' strings.
    Returns normalised list of transaction dicts.
    """
    all_transactions = []
    page = 1     
    while True:
        resp = requests.get(
            f'{MONO_BASE}/v2/accounts/{account_id}/transactions',
            params={'start': start, 'end': end, 'page': page},
            headers=get_headers(), timeout=MONO_TIMEOUT
        )
        resp.raise_for_status()
        data = resp.json()
        data_block = data.get('data', {})
        transactions = data_block.get('transactions', []) if isinstance(data_block, dict) else data_block
        if not isinstance(transactions, list):
            transactions = data.get('transactions', [])
        all_transactions.extend(transactions)
        if not data.get('paging', {}).get('next') or not paginate:
            break
        page += 1
    return [normalise_transaction(t) for t in all_transactions]

def normalise_transaction(raw: dict) -> dict:
    """Convert Mono transaction format to internal Transaction schema."""
    amount = abs(raw.get('amount', 0)) / 100  # Mono uses kobo
    is_debit = raw.get('type') == 'debit'
    return {
        'mono_transaction_id': raw.get('_id') or raw.get('id'),
        'amount': amount,
        'transaction_type': classify_transaction(raw, is_debit),
        'timestamp': raw.get('date'),
        'description': raw.get('narration', ''),
        'source': 'mono'
    }

def classify_transaction(raw: dict, is_debit: bool) -> str:
    narration = raw.get('narration', '').lower()
    if 'salary' in narration or 'payroll' in narration:
        return 'payroll'
    if 'transfer' in narration and is_debit:
        return 'transfer_out'
    if is_debit:
        return 'purchase'
    return 'sale'
