declare const process: any;

export default async function handler(req: any, res: any) {
  const allowedOrigins = (process.env.FRONTEND_ALLOWED_ORIGINS || 'https://ntaxng.vercel.app,http://localhost:3000')
    .split(',').map((origin: string) => origin.trim().replace(/\/$/, '')).filter(Boolean);
  const requestOrigin = String(req.headers?.origin || '').replace(/\/$/, '');
  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { code } = req.body || {};
  if (typeof code !== 'string' || code.length < 8 || code.length > 2000) {
    return res.status(400).json({ error: 'Missing Mono authorization code' });
  }

  const secretKey = process.env.MONO_SECRET_KEY;
  if (!secretKey) {
    return res.status(503).json({ error: 'Mono is not configured on the server.' });
  }

  try {
    // 1. Exchange authorization code for account ID via Mono API v2
    const fetchWithTimeout = async (url: string, options: any) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      try {
        return await fetch(url, { ...options, signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
    };
    const authResp = await fetchWithTimeout('https://api.withmono.com/v2/accounts/auth', {
      method: 'POST',
      headers: {
        'mono-sec-key': secretKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ code })
    });

    if (!authResp.ok) {
      const errData: any = await authResp.json().catch(() => ({}));
      return res.status(authResp.status >= 400 && authResp.status < 500 ? 400 : 502).json({
        error: errData.message || `Mono authorization failed (${authResp.status}).`
      });
    }

    const authData: any = await authResp.json();
    const accountId = authData.id || authData.data?.id;

    if (!accountId) {
      return res.status(502).json({ error: 'Mono did not return an account ID.' });
    }

    // 2. Fetch Account Details via Mono API v2
    if (typeof accountId !== 'string' || !/^[A-Za-z0-9_-]{3,200}$/.test(accountId)) {
      return res.status(502).json({ error: 'Mono returned an invalid account identifier.' });
    }
    const accResp = await fetchWithTimeout(`https://api.withmono.com/v2/accounts/${encodeURIComponent(accountId)}`, {
      headers: { 'mono-sec-key': secretKey }
    });
    const accJson: any = accResp.ok ? await accResp.json() : {};
    if (!accResp.ok) return res.status(502).json({ error: 'Mono account details could not be retrieved.' });
    const accData = accJson.data?.account || accJson.data || accJson.account || {};
    const accountStatus = accJson.meta?.data_status || accJson.data_status || accData.data_status || '';

    // 3. Fetch Transactions via Mono API v2. A newly linked account can be
    // available before its transaction data has finished processing.
    let rawTxs: any[] = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const txResp = await fetchWithTimeout(`https://api.withmono.com/v2/accounts/${encodeURIComponent(accountId)}/transactions?paginate=false`, {
        headers: {
          'mono-sec-key': secretKey,
          'accept': 'application/json',
          'x-real-time': 'true'
        }
      });
      const txJson: any = txResp.ok ? await txResp.json() : {};
      const candidate = txJson.data?.transactions || txJson.data || txJson.transactions || [];
      rawTxs = Array.isArray(candidate) ? candidate : [];
      if (rawTxs.length > 0 || accountStatus !== 'PROCESSING' || attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    const bankName = accData.institution?.name || accData.institution || 'Mono Connected Bank';
    const accountNum = accData.accountNumber || '';

    // Normalize Mono kobo amounts to clean Naira numbers
    let normalized = rawTxs.map((t: any) => {
      const externalId = t._id || t.id;
      if (!externalId) return null;
      const isCredit = (t.type || '').toLowerCase() === 'credit';
      const rawAmt = Number(t.amount || 0);
      // Mono returns Nigerian amounts in kobo. Convert exactly once to naira.
      const amountNaira = rawAmt / 100;
      return {
        id: String(externalId),
        date: t.date ? String(t.date).split('T')[0] : '',
        narration: t.narration || 'Mono Bank Transaction',
        amount: amountNaira,
        type: isCredit ? 'Credit' : 'Debit',
        balance: t.balance !== undefined ? t.balance / 100 : undefined,
        source: `${bankName} (Mono Feed)`
      };
    }).filter(Boolean);

    return res.status(200).json({
      success: true,
      accountId,
      account: {
        institution: { name: bankName },
        accountNumber: accountNum,
        currency: 'NGN',
        type: accData.type || 'SAVINGS'
      },
      transactions: normalized,
      dataStatus: accountStatus || undefined,
      warning: normalized.length === 0
        ? accountStatus === 'PROCESSING'
          ? 'Mono is still preparing this account data. Please retry in a few seconds.'
          : 'Mono returned no transactions for this account.'
        : undefined
    });
  } catch (error: any) {
    console.error('Internal server error during Mono sync:', error);
    return res.status(502).json({ error: 'Mono could not be reached. Please try again.' });
  }
}

