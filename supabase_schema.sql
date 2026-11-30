-- ============================================================================
-- NTAX - NIGERIA TAX INTELLIGENCE & COMPLIANCE PLATFORM
-- Supabase PostgreSQL Database Schema
-- ============================================================================

-- 1. PROFILES TABLE (Taxpayer Profiles)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT DEFAULT '',
    taxpayer_type TEXT DEFAULT 'Limited Company', -- 'Individual', 'Sole Trader', 'Limited Company', 'Partnership'
    business_name TEXT DEFAULT '',
    tin TEXT DEFAULT '', -- Tax Identification Number
    cac_number TEXT DEFAULT '', -- RC / BN Number
    state_of_residence TEXT DEFAULT 'Lagos',
    tax_office TEXT DEFAULT 'FIRS MSTO Victoria Island',
    industry TEXT DEFAULT 'Information Technology & Services',
    cac_status TEXT DEFAULT 'Registered',
    is_professional_services BOOLEAN DEFAULT TRUE,
    is_agricultural BOOLEAN DEFAULT FALSE,
    employee_count INTEGER DEFAULT 12,
    annual_turnover NUMERIC(18,2) DEFAULT 28500000.00,
    total_fixed_assets NUMERIC(18,2) DEFAULT 8000000.00,
    monthly_expenses NUMERIC(18,2) DEFAULT 1500000.00,
    payroll_estimate NUMERIC(18,2) DEFAULT 800000.00,
    annual_rent NUMERIC(18,2) DEFAULT 2400000.00,
    has_mortgage BOOLEAN DEFAULT FALSE,
    is_owner_occupied BOOLEAN DEFAULT FALSE,
    is_pension_contributor BOOLEAN DEFAULT TRUE,
    is_pra_compliant BOOLEAN DEFAULT TRUE,
    pension_contribution NUMERIC(18,2) DEFAULT 450000.00,
    is_vat_registered BOOLEAN DEFAULT TRUE,
    bank_connected BOOLEAN DEFAULT TRUE,
    connected_bank_name TEXT DEFAULT 'Guaranty Trust Bank (GTBank)',
    bank_disconnected BOOLEAN DEFAULT FALSE,
    is_onboarded BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile" 
ON public.profiles FOR SELECT 
USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" 
ON public.profiles FOR INSERT 
WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
ON public.profiles FOR UPDATE 
USING (auth.uid() = id);

-- 2. TRANSACTIONS TABLE
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    transaction_id TEXT NOT NULL,
    date DATE NOT NULL,
    narration TEXT NOT NULL,
    counterparty TEXT NOT NULL,
    amount NUMERIC(18,2) NOT NULL,
    type TEXT NOT NULL, -- 'Credit', 'Debit'
    category TEXT DEFAULT 'Sales', -- 'Sales', 'Operating Expense', 'Payroll', 'Bank Charges', 'Tax Payment', 'Asset Purchase'
    tax_treatment TEXT DEFAULT 'Taxable', -- 'Taxable', 'Zero-rated', 'Exempt', 'Non-taxable', 'Needs Review'
    confidence NUMERIC(5,2) DEFAULT 95.0,
    rule_id TEXT DEFAULT 'R_SUPPLY_01',
    rule_citation TEXT DEFAULT 'Nigeria Tax Act 2025 Section 143 (Taxable Supplies)',
    status TEXT DEFAULT 'Classified', -- 'Classified', 'Needs Review', 'Pending'
    vat_applicable BOOLEAN DEFAULT TRUE,
    vat_amount NUMERIC(18,2) DEFAULT 0.00,
    wht_applicable BOOLEAN DEFAULT FALSE,
    wht_rate NUMERIC(5,2) DEFAULT 0.00,
    wht_amount NUMERIC(18,2) DEFAULT 0.00,
    source TEXT DEFAULT 'Mono Bank Feed',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own transactions" ON public.transactions FOR ALL USING (auth.uid() = user_id);

-- 3. TAX FILINGS & INVOICES TABLE
CREATE TABLE IF NOT EXISTS public.tax_filings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    invoice_number TEXT NOT NULL,
    recipient TEXT NOT NULL,
    tin TEXT DEFAULT '',
    amount NUMERIC(18,2) NOT NULL,
    vat_amount NUMERIC(18,2) DEFAULT 0.00,
    wht_amount NUMERIC(18,2) DEFAULT 0.00,
    total_amount NUMERIC(18,2) NOT NULL,
    tax_type TEXT NOT NULL, -- 'VAT Return', 'CIT Assessment', 'PAYE Schedule', 'Commercial Invoice'
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    rrr_code TEXT NOT NULL, -- Remita Retrieval Reference
    status TEXT DEFAULT 'Paid', -- 'Paid', 'Pending', 'Overdue'
    payment_method TEXT DEFAULT 'Remita / TaxPro Max',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.tax_filings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own tax filings" ON public.tax_filings FOR ALL USING (auth.uid() = user_id);

-- 4. DOCUMENTS & TAX FILES TABLE
CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL, -- 'VAT Returns', 'Audited Accounts', 'WHT Credit Notes', 'Receipts', 'Corporate CAC'
    file_size TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_url TEXT DEFAULT '',
    uploaded_at TIMESTAMPTZ DEFAULT NOW(),
    status TEXT DEFAULT 'Verified'
);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own documents" ON public.documents FOR ALL USING (auth.uid() = user_id);

-- 5. COMPLIANCE TASKS TABLE
CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'FIRS Compliance',
    status TEXT DEFAULT 'in_progress', -- 'todo', 'in_progress', 'completed'
    priority TEXT DEFAULT 'high', -- 'low', 'medium', 'high', 'critical'
    due_date DATE NOT NULL,
    assignee TEXT DEFAULT 'Adeola Kolade',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own tasks" ON public.tasks FOR ALL USING (auth.uid() = user_id);

-- 6. CALENDAR DEADLINES & REMINDERS TABLE
CREATE TABLE IF NOT EXISTS public.calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    agency TEXT NOT NULL, -- 'FIRS', 'LIRS', 'State IRS', 'CAC'
    event_date DATE NOT NULL,
    penalty_summary TEXT DEFAULT '',
    statutory_law TEXT DEFAULT '',
    is_completed BOOLEAN DEFAULT FALSE,
    reminder_days INTEGER DEFAULT 3,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own calendar events" ON public.calendar_events FOR ALL USING (auth.uid() = user_id);

-- 7. AI TAX CHAT SESSIONS & MESSAGES TABLE
CREATE TABLE IF NOT EXISTS public.ai_chats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    title TEXT NOT NULL,
    messages JSONB NOT NULL DEFAULT '[]'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ai_chats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own ai chats" ON public.ai_chats FOR ALL USING (auth.uid() = user_id);

-- 8. INTEGRATIONS TABLE
CREATE TABLE IF NOT EXISTS public.integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    provider TEXT NOT NULL, -- 'mono', 'quickbooks', 'firs_taxpro', 'lirs_etax', 'remita', 'google_drive'
    provider_name TEXT NOT NULL,
    is_connected BOOLEAN DEFAULT FALSE,
    account_identifier TEXT DEFAULT '',
    last_synced_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own integrations" ON public.integrations FOR ALL USING (auth.uid() = user_id);

-- 10. REFUND CLAIMS & RECONCILIATION TABLE (NTA 2025 Section 150)
CREATE TABLE IF NOT EXISTS public.refund_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    claim_number TEXT NOT NULL,
    refund_type TEXT NOT NULL, -- 'VAT Input Surplus', 'WHT Credit Overpayment', 'EMTL Reversal'
    amount NUMERIC(18,2) NOT NULL,
    tax_period TEXT NOT NULL,
    status TEXT DEFAULT 'Eligible', -- 'Eligible', 'Submitted', 'Reconciled', 'Paid'
    statutory_citation TEXT DEFAULT 'Nigeria Tax Act 2025 Section 150',
    schedule_data JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.refund_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own refund claims" ON public.refund_claims FOR ALL USING (auth.uid() = user_id);

-- 11. OSV SNAPSHOTS TABLE (Obligation State Vectors)
CREATE TABLE IF NOT EXISTS public.osv_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    vat_liability NUMERIC(18,2) DEFAULT 0.00,
    cit_liability NUMERIC(18,2) DEFAULT 0.00,
    paye_liability NUMERIC(18,2) DEFAULT 0.00,
    stamp_duty_accumulated NUMERIC(18,2) DEFAULT 0.00,
    deadline_proximity_score NUMERIC(5,4) DEFAULT 0.00,
    compliance_risk_score NUMERIC(5,4) DEFAULT 0.00,
    trigger_event TEXT DEFAULT 'transaction_update',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.osv_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own osv snapshots" ON public.osv_snapshots FOR ALL USING (auth.uid() = user_id);

-- 12. COMPLIANCE NOTIFICATION FEED (CWNA Engine)
CREATE TABLE IF NOT EXISTS public.feed_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    tax_type TEXT NOT NULL,
    urgency TEXT NOT NULL, -- 'informational', 'warning', 'critical'
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    penalty_amount NUMERIC(18,2),
    deadline DATE,
    notification_score NUMERIC(6,4) DEFAULT 0.00,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.feed_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own feed items" ON public.feed_items FOR ALL USING (auth.uid() = user_id);


-- TRIGGER: Automatically create profile on new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, name, email, taxpayer_type)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
        new.email,
        COALESCE(new.raw_user_meta_data->>'taxpayer_type', 'Limited Company')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
