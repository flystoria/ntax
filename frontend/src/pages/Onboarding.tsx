import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import type { UserProfile } from '../context/AuthContext';
import Connect from '@mono.co/connect.js';
import { syncMonoWithCode } from '../utils/monoSandboxService';
import {
  BuildingOffice2Icon as Building2,
  UserIcon as User,
  UsersIcon as Users,
  ChevronRightIcon as ChevronRight,
  ArrowLeftIcon as ArrowLeft,
  ShieldCheckIcon as ShieldCheck,
  BanknotesIcon as PiggyBank,
  HomeIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import { motion, AnimatePresence } from 'framer-motion';

const haptic = () => { try { window.navigator?.vibrate?.(8); } catch {} };



type OnboardingStep =
  | 'welcome'
  | 'type_select'
  | 'business_info'
  | 'financials'
  | 'rent_housing'
  | 'pension'
  | 'bank_intro'
  | 'mono_connect'
  | 'manual_alt'
  | 'summary';



const PROGRESS_STEPS: OnboardingStep[] = [
  'type_select', 'business_info', 'financials',
  'rent_housing', 'pension', 'bank_intro', 'mono_connect',
];

// Toggle switch component
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="relative inline-flex items-center cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => { haptic(); onChange(e.target.checked); }}
        className="sr-only peer"
      />
      <div className="w-9 h-5 bg-slate-200 rounded-full peer peer-focus:ring-0 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:bg-white peer-checked:bg-[#1E3523] border border-slate-300"></div>
    </label>
  );
}

// Currency input
function CurrencyInput({
  label, hint, placeholder, value, onChange,
}: {
  label: string; hint?: string; placeholder?: string;
  value: number; onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-500 mb-1.5">{label}</label>
      <div className="relative">
        <span className="absolute left-3.5 top-3 text-xs text-slate-400 font-bold">₦</span>
        <input
          type="text"
          placeholder={placeholder ?? 'e.g. 1,000,000'}
          value={value === 0 ? '' : value.toLocaleString()}
          onChange={(e) => onChange(Number(e.target.value.replace(/,/g, '')))}
          className="w-full bg-white border border-slate-200 rounded-xl py-3 pl-8 pr-3 text-xs focus:outline-none focus:border-[#1E3523] font-mono text-slate-900"
        />
      </div>
      {hint && <p className="text-[10px] text-[#5F7361] mt-1.5 leading-relaxed font-semibold">{hint}</p>}
    </div>
  );
}

export default function Onboarding({ onFinish }: { onFinish?: () => void }) {
  const { user, updateOnboarding, completeOnboarding } = useAuth();
  const [step, setStep] = useState<OnboardingStep>('welcome');

  // ── Form States ──────────────────────────────────────────────
  const [taxpayerType, setTaxpayerType] = useState<UserProfile['taxpayerType']>(user?.taxpayerType || 'Individual');
  const [businessName, setBusinessName] = useState(user?.businessName || '');
  const [industry, setIndustry] = useState(user?.industry || 'Services');
  const [cacStatus, setCacStatus] = useState<UserProfile['cacStatus']>(user?.cacStatus || 'Unregistered');
  const [isProfessionalServices, setIsProfessionalServices] = useState(user?.isProfessionalServices || false);
  const [isAgricultural, setIsAgricultural] = useState(user?.isAgricultural || false);
  const [employeesCount, setEmployeesCount] = useState(user?.employeesCount || 0);

  const [turnover, setTurnover] = useState<number>(user?.turnover || 0);
  const [fixedAssets, setFixedAssets] = useState<number>(user?.fixedAssets || 0);
  const [monthlyExpenses, setMonthlyExpenses] = useState<number>(user?.monthlyExpenses || 0);
  const [payrollEstimate, setPayrollEstimate] = useState<number>(user?.payrollEstimate || 0);

  const [annualRent, setAnnualRent] = useState<number>(user?.annualRent || 0);
  const [hasMortgage, setHasMortgage] = useState(user?.hasMortgage || false);
  const [isOwnerOccupied, setIsOwnerOccupied] = useState(user?.isOwnerOccupied || false);

  const [isPensionContributor, setIsPensionContributor] = useState(user?.isPensionContributor || false);
  const [isPraCompliant, setIsPraCompliant] = useState(user?.isPraCompliant || false);
  const [pensionContribution, setPensionContribution] = useState<number>(user?.pensionContribution || 0);

  // ── Bank Connection State ────────────────────────────────────
  const [bankConnected, setBankConnected] = useState(user?.bankConnected || false);
  const [connectedBankName, setConnectedBankName] = useState<string | null>(user?.connectedBankName || null);

  const [formError, setFormError] = useState<string | null>(null);

  // ── Tax Calculations ─────────────────────────────────────────
  const VAT_THRESHOLD = 25_000_000;

  const rentReliefEligibility = !isOwnerOccupied && annualRent > 0;
  const rentReliefAmount = rentReliefEligibility ? Math.min(annualRent * 0.1, 240_000) : 0;

  const pensionReliefEligibility = isPensionContributor && pensionContribution > 0;
  const pensionSavingsEstimate = pensionReliefEligibility ? Math.round(pensionContribution * 0.2) : 0;

  const getTaxClass = (t: number) => {
    if (t < 25_000_000) return { label: 'Micro / Small Business', rate: '0% CIT', desc: 'You\'re exempt from Company Income Tax!' };
    if (t <= 100_000_000) return { label: 'Medium Business', rate: '20% CIT', desc: '20% Company Income Tax applies.' };
    return { label: 'Large Business', rate: '30% CIT', desc: '30% Company Income Tax applies.' };
  };
  const currentTaxClass = getTaxClass(turnover);

  // Estimated monthly VAT (7.5% of sales ÷ 12) if above threshold
  const monthlyVAT = turnover >= VAT_THRESHOLD ? Math.round((turnover * 0.075) / 12) : 0;
  // Estimated monthly PAYE (flat indicative)
  const monthlyPAYE = payrollEstimate > 0 ? Math.round(payrollEstimate * 0.05) : 0;

  // ── Persist helper ───────────────────────────────────────────
  const saveCurrentProgress = () => {
    updateOnboarding({
      taxpayerType, businessName, industry, cacStatus,
      isProfessionalServices, isAgricultural, employeesCount,
      turnover, fixedAssets, monthlyExpenses, payrollEstimate,
      annualRent, hasMortgage, isOwnerOccupied,
      isPensionContributor, isPraCompliant, pensionContribution,
      bankConnected, connectedBankName,
    });
  };

  // ── Navigation ───────────────────────────────────────────────
  const handleNext = () => {
    setFormError(null);
    saveCurrentProgress();

    if (step === 'welcome') { setStep('type_select'); }
    else if (step === 'type_select') {
      setStep(taxpayerType === 'Individual' ? 'financials' : 'business_info');
    }
    else if (step === 'business_info') {
      if (!businessName.trim()) { setFormError('Please enter your business name to continue.'); return; }
      setStep('financials');
    }
    else if (step === 'financials') {
      if (turnover <= 0) {
        setFormError(taxpayerType === 'Individual'
          ? 'Please enter your yearly income so we can estimate your taxes.'
          : 'Please enter your annual sales so we can estimate your taxes.');
        return;
      }
      setStep('rent_housing');
    }
    else if (step === 'rent_housing') { setStep('pension'); }
    else if (step === 'pension') { setStep('bank_intro'); }
    else if (step === 'bank_intro') { setStep('mono_connect'); }
    else if (step === 'mono_connect' || step === 'manual_alt') { setStep('summary'); }
  };

  const handleBack = () => {
    setFormError(null);
    if (step === 'type_select') setStep('welcome');
    else if (step === 'business_info') setStep('type_select');
    else if (step === 'financials') setStep(taxpayerType === 'Individual' ? 'type_select' : 'business_info');
    else if (step === 'rent_housing') setStep('financials');
    else if (step === 'pension') setStep('rent_housing');
    else if (step === 'bank_intro') setStep('pension');
    else if (step === 'mono_connect') setStep('bank_intro');
    else if (step === 'manual_alt') setStep('bank_intro');
    else if (step === 'summary') setStep(bankConnected ? 'mono_connect' : 'manual_alt');
  };

  const handleSkipBank = () => {
    setBankConnected(false);
    setConnectedBankName(null);
    saveCurrentProgress();
    setStep('manual_alt');
  };

  const openMonoConnect = () => {
    try {
      const monoInstance = new Connect({
        key: import.meta.env.VITE_MONO_PUBLIC_KEY || "test_pk_kdmswxznpmyht19zomtn",
        onSuccess: async ({ code }: { code: string }) => {
          try {
            const res = await syncMonoWithCode(code);
            const bName = `${res.bankName || 'Bank'} (Mono Feed)`;
            setBankConnected(true);
            setConnectedBankName(bName);
            updateOnboarding({ bankConnected: true, connectedBankName: bName });
          } catch (e) {
            console.warn('Mono onboarding sync failed:', e);
            setBankConnected(false);
            setFormError(e instanceof Error ? e.message : 'Mono could not sync this account. Please retry.');
            return;
          }
          setStep('summary');
        },
        onClose: () => {
          console.log("Mono widget closed");
        }
      });
      monoInstance.setup();
      monoInstance.open();
    } catch (err) {
      console.error("Failed to load Mono Connect widget:", err);
      setFormError("Could not launch bank connection. Please select manual entry or retry.");
    }
  };

  // ── Progress indicator ───────────────────────────────────────
  const progressIndex = PROGRESS_STEPS.indexOf(step as any);
  const showProgress = progressIndex !== -1;

  // ── Render ───────────────────────────────────────────────────
  return (
    <div className="min-h-screen text-[#0F1A10] flex flex-col" style={{ background: 'linear-gradient(160deg,#EEF1EC 0%,#F5F7F4 60%,#EEF1EC 100%)' }}>

      {/* ── Header ── */}
      <header className="px-6 pt-8 pb-4 flex justify-between items-center bg-white/50 backdrop-blur-md border-b border-[#1E3523]/5 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          {step !== 'welcome' && (
            <button
              onClick={() => { haptic(); handleBack(); }}
              className="p-1 text-[#5F7361] hover:text-[#1E3523] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h1 className="text-sm font-black tracking-tight text-slate-900">NTAX</h1>
            <p className="text-[9px] text-[#5F7361] font-bold uppercase tracking-wider">Tax Setup</p>
          </div>
        </div>

        {showProgress && (
          <div className="flex items-center gap-1">
            {PROGRESS_STEPS.map((s, i) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i <= progressIndex ? 'bg-[#1E3523] w-5' : 'bg-slate-200 w-3'
                }`}
              />
            ))}
          </div>
        )}

        {step === 'summary' && (
          <span className="text-[10px] font-bold text-[#25C974] bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            All done! 🎉
          </span>
        )}
      </header>

      {/* ── Main ── */}
      <main className="flex-1 max-w-xl w-full mx-auto px-6 py-6 flex flex-col justify-center">

        {formError && (
          <div className="mb-5 p-4 bg-red-50 border border-red-100 text-red-700 text-xs rounded-2xl flex gap-2 items-center font-bold">
            <span>⚠️</span>
            <span>{formError}</span>
          </div>
        )}

        <AnimatePresence mode="wait">

          {/* ══════════════════════════════════════════════════════
              STEP 1 — WELCOME
          ══════════════════════════════════════════════════════ */}
          {step === 'welcome' && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="text-center space-y-3">
                <div className="w-16 h-16 bg-[#EEF1EC] rounded-full flex items-center justify-center text-[#1E3523] mx-auto border border-[#1E3523]/10">
                  <span className="text-3xl">🎉</span>
                </div>
                <h2 className="text-2xl font-black tracking-tight text-slate-900">
                  Welcome! Let's get your taxes sorted
                </h2>
                <p className="text-xs text-[#5F7361] leading-relaxed max-w-sm mx-auto font-semibold">
                  We'll ask you a few simple questions to understand your business. Then we'll show you exactly what taxes you owe and how to pay less — legally!
                </p>
              </div>

              <div className="bg-white border border-slate-200/60 rounded-2xl p-5 space-y-4 shadow-sm">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Here's what we'll do:</span>

                {[
                  { emoji: '🔍', title: 'Find out what taxes apply to you', desc: 'Based on your business size and type, we\'ll check which taxes are relevant to you.' },
                  { emoji: '💰', title: 'Find money you can save legally', desc: 'Pension, rent, staff costs — we\'ll find every deduction you\'re entitled to.' },
                  { emoji: '🏦', title: 'Optionally connect your bank', desc: 'Link your account to automatically track income and expenses — read-only, totally safe.' },
                ].map((item) => (
                  <div key={item.title} className="flex gap-3 items-start">
                    <span className="text-lg shrink-0">{item.emoji}</span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">{item.title}</h4>
                      <p className="text-[10px] text-[#5F7361] mt-0.5 leading-relaxed font-semibold">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => { haptic(); handleNext(); }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Let's start! <ChevronRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 2 — BUSINESS TYPE
          ══════════════════════════════════════════════════════ */}
          {step === 'type_select' && (
            <motion.div
              key="type_select"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="space-y-1 text-center">
                <h2 className="text-xl font-bold text-slate-900">What kind of business do you run?</h2>
                <p className="text-xs text-slate-500 font-medium">Pick the one that fits you best. Don't worry, you can change it later.</p>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {[
                  {
                    id: 'Individual',
                    emoji: '👤',
                    label: 'Just me',
                    desc: 'I\'m an individual, freelancer, or employee.',
                    icon: <User className="w-5 h-5" />,
                  },
                  {
                    id: 'Sole Trader',
                    emoji: '📁',
                    label: 'My own small business',
                    desc: 'I run a business myself — no company registered.',
                    icon: <Building2 className="w-5 h-5" />,
                  },
                  {
                    id: 'Limited Company',
                    emoji: '🏢',
                    label: 'Registered company',
                    desc: 'My business is an LTD or PLC with CAC.',
                    icon: <Building2 className="w-5 h-5" />,
                  },
                  {
                    id: 'Partnership',
                    emoji: '🤝',
                    label: 'Business with partners',
                    desc: 'I run the business with one or more people.',
                    icon: <Users className="w-5 h-5" />,
                  },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => { haptic(); setTaxpayerType(item.id as UserProfile['taxpayerType']); }}
                    className={`p-4 rounded-2xl border text-left flex flex-col justify-between min-h-[145px] transition-all cursor-pointer ${
                      taxpayerType === item.id
                        ? 'bg-[#EEF1EC] border-[#1E3523] shadow-sm'
                        : 'bg-white/80 border-[#1E3523]/5 hover:border-slate-300'
                    }`}
                  >
                    <span className="text-2xl">{item.emoji}</span>
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-slate-800 block">{item.label}</span>
                      <span className="text-[10px] text-[#5F7361] leading-tight block font-semibold">{item.desc}</span>
                    </div>
                  </button>
                ))}
              </div>

              <button
                onClick={() => { haptic(); handleNext(); }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all cursor-pointer"
              >
                Continue
              </button>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 3 — BUSINESS INFO
          ══════════════════════════════════════════════════════ */}
          {step === 'business_info' && (
            <motion.div
              key="business_info"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="space-y-1 text-center">
                <h2 className="text-xl font-bold text-slate-900">Tell us about your business</h2>
                <p className="text-xs text-slate-500 font-medium">Just a few quick details — this helps us set up your tax profile correctly.</p>
              </div>

              <div className="space-y-4">
                {/* Business name */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">What is your business called?</label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Chidi's Logistics, Adaeze Fabrics..."
                    className="w-full bg-white border border-slate-200 rounded-xl py-3 px-4 text-xs focus:outline-none focus:border-[#1E3523] transition-colors text-slate-900 placeholder-slate-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Industry */}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">What does your business do?</label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl py-3 px-3 text-xs focus:outline-none focus:border-[#1E3523] text-slate-700 transition-colors"
                    >
                      <option value="Services">Professional Services</option>
                      <option value="Retail">Retail / Trading</option>
                      <option value="Agriculture">Farming / Agriculture</option>
                      <option value="Technology">Technology / Software</option>
                      <option value="Manufacturing">Manufacturing</option>
                      <option value="Logistics">Transport / Logistics</option>
                      <option value="Food">Food & Beverages</option>
                      <option value="Education">Education / Training</option>
                      <option value="Healthcare">Healthcare</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {/* CAC */}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">Are you registered with CAC?</label>
                    <div className="flex gap-2">
                      {[
                        { val: 'Registered', label: 'Yes ✅' },
                        { val: 'Unregistered', label: 'Not yet' },
                      ].map(({ val, label }) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => { haptic(); setCacStatus(val as UserProfile['cacStatus']); }}
                          className={`flex-1 py-3 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                            cacStatus === val
                              ? 'bg-[#EEF1EC] border-[#1E3523] text-[#1E3523]'
                              : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Toggle questions */}
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">Are you a lawyer, doctor, accountant, or consultant?</h4>
                      <p className="text-[9px] text-[#5F7361] leading-tight mt-0.5 font-semibold">Professional service firms have different tax rules under Nigerian law.</p>
                    </div>
                    <Toggle checked={isProfessionalServices} onChange={setIsProfessionalServices} />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">Is your main business farming or agriculture?</h4>
                      <p className="text-[9px] text-[#5F7361] leading-tight mt-0.5 font-semibold">Agricultural businesses get special tax-free treatment in Nigeria.</p>
                    </div>
                    <Toggle checked={isAgricultural} onChange={setIsAgricultural} />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">How many people work for you? ({employeesCount})</h4>
                      <p className="text-[9px] text-[#5F7361] leading-tight mt-0.5 font-semibold">If you have staff, you'll need to pay PAYE (staff tax) every month.</p>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      value={employeesCount}
                      onChange={(e) => setEmployeesCount(parseInt(e.target.value))}
                      className="w-24 accent-[#1E3523] h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={() => { haptic(); handleNext(); }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all mt-2 cursor-pointer"
              >
                Continue
              </button>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 4 — FINANCIALS
          ══════════════════════════════════════════════════════ */}
          {step === 'financials' && (
            <motion.div
              key="financials"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {taxpayerType === 'Individual' ? (
                <>
                  <div className="space-y-1 text-center">
                    <h2 className="text-xl font-bold text-slate-900">How much do you earn in a year?</h2>
                    <p className="text-xs text-slate-500 font-medium">Don't worry — this is just to estimate your taxes. You can update it anytime.</p>
                  </div>

                  <CurrencyInput
                    label="Your total income or salary per year (₦)"
                    placeholder="e.g. 5,000,000"
                    hint="This is your income before any deductions. We'll use it to work out your Personal Income Tax."
                    value={turnover}
                    onChange={setTurnover}
                  />

                  {turnover > 0 && (
                    <div className="p-4 bg-[#EEF1EC] border border-[#1E3523]/10 rounded-2xl flex items-center gap-3 shadow-sm">
                      <span className="text-2xl shrink-0">🎁</span>
                      <div>
                        <h4 className="text-xs font-bold text-[#1E3523]">You automatically get tax-free allowances!</h4>
                        <p className="text-[10px] text-[#5F7361] leading-tight mt-0.5 font-semibold">
                          Nigerian law gives you ₦200,000 + 20% of your income tax-free automatically. We'll apply this to bring your bill down.
                        </p>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="space-y-1 text-center">
                    <h2 className="text-xl font-bold text-slate-900">How much does your business make?</h2>
                    <p className="text-xs text-slate-500 font-medium">Rough estimates are fine — you can update these later. We just need a starting point.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <CurrencyInput
                      label="Total sales / income per year (₦)"
                      placeholder="e.g. 28,000,000"
                      value={turnover}
                      onChange={setTurnover}
                    />
                    <CurrencyInput
                      label="Value of business equipment & assets (₦)"
                      placeholder="e.g. 5,000,000"
                      value={fixedAssets}
                      onChange={setFixedAssets}
                    />
                    <CurrencyInput
                      label="Total monthly expenses (₦)"
                      placeholder="e.g. 1,200,000"
                      value={monthlyExpenses}
                      onChange={setMonthlyExpenses}
                    />
                    <CurrencyInput
                      label="Total monthly salary for all staff (₦)"
                      placeholder="e.g. 600,000"
                      value={payrollEstimate}
                      onChange={setPayrollEstimate}
                    />
                  </div>

                  {/* VAT progress bar */}
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3 shadow-sm">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-[#5F7361]">VAT Registration Limit</span>
                      <span className="font-bold text-slate-800">₦25M limit</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${turnover >= VAT_THRESHOLD ? 'bg-amber-500' : 'bg-[#1E3523]'}`}
                        style={{ width: `${Math.min((turnover / VAT_THRESHOLD) * 100, 100)}%` }}
                      />
                    </div>
                    {turnover >= VAT_THRESHOLD ? (
                      <p className="text-[10px] text-amber-700 font-bold">
                        ⚠️ Your sales are above ₦25M. You need to register for VAT and charge your customers 7.5%. We'll remind you!
                      </p>
                    ) : (
                      <p className="text-[10px] text-[#5F7361] font-semibold">
                        ✅ You're under the ₦25M limit — no need to charge VAT yet. ({Math.round((turnover / VAT_THRESHOLD) * 100)}% of limit)
                      </p>
                    )}
                  </div>

                  {turnover > 0 && (
                    <div className="p-4 bg-white border border-slate-200 rounded-2xl flex items-center justify-between shadow-sm">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Your Company Tax Rate</span>
                        <h4 className="text-xs font-bold text-slate-800 mt-1">{currentTaxClass.label}</h4>
                        <p className="text-[9px] text-[#5F7361] mt-0.5 font-semibold">{currentTaxClass.desc}</p>
                      </div>
                      <span className="text-xl font-black text-[#1E3523] font-mono">{currentTaxClass.rate}</span>
                    </div>
                  )}
                </>
              )}

              <button
                onClick={() => { haptic(); handleNext(); }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all mt-2 cursor-pointer"
              >
                Continue
              </button>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 5 — RENT / HOUSING
          ══════════════════════════════════════════════════════ */}
          {step === 'rent_housing' && (
            <motion.div
              key="rent_housing"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="space-y-1 text-center">
                <h2 className="text-xl font-bold text-slate-900">Do you pay rent?</h2>
                <p className="text-xs text-slate-500 font-medium">Rent can actually reduce your tax bill. Let's see if you qualify for relief!</p>
              </div>

              {/* Housing options */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: '🏠 I pay rent', val: 'rent' },
                  { label: '🏡 I own the property', val: 'own' },
                  { label: '📦 No fixed location', val: 'none' },
                ].map(({ label, val }) => {
                  const isSelected =
                    val === 'rent' ? (!isOwnerOccupied && annualRent >= 0 && !hasMortgage && !isOwnerOccupied)
                    : val === 'own' ? isOwnerOccupied
                    : false;
                  return (
                    <button
                      key={val}
                      onClick={() => {
                        haptic();
                        if (val === 'own') { setIsOwnerOccupied(true); setAnnualRent(0); }
                        else if (val === 'none') { setIsOwnerOccupied(false); setAnnualRent(0); }
                        else { setIsOwnerOccupied(false); }
                      }}
                      className={`p-3 rounded-2xl border text-center text-xs font-bold transition-all cursor-pointer ${
                        isSelected ? 'bg-[#EEF1EC] border-[#1E3523] text-[#1E3523]' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {!isOwnerOccupied && (
                <CurrencyInput
                  label="How much rent do you pay per year? (₦)"
                  placeholder="e.g. 1,800,000"
                  value={annualRent}
                  onChange={setAnnualRent}
                />
              )}

              <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4 shadow-sm">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Are you paying a mortgage?</h4>
                    <p className="text-[9px] text-[#5F7361] leading-tight mt-0.5 font-semibold">If you're buying your home on credit, the interest is 100% tax-free in Nigeria.</p>
                  </div>
                  <Toggle checked={hasMortgage} onChange={setHasMortgage} />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Do you own the house you live in?</h4>
                    <p className="text-[9px] text-[#5F7361] leading-tight mt-0.5 font-semibold">Switch this on if you own the property and live in it yourself.</p>
                  </div>
                  <Toggle checked={isOwnerOccupied} onChange={setIsOwnerOccupied} />
                </div>
              </div>

              {rentReliefEligibility && (
                <div className="p-4 bg-[#EEF1EC] border border-[#1E3523]/10 text-[#1E3523] text-xs rounded-2xl flex gap-3 items-center">
                  <PiggyBank className="w-6 h-6 shrink-0 text-[#1E3523]" />
                  <div>
                    <h4 className="font-bold">🎉 You qualify for Rent Relief!</h4>
                    <p className="text-[10px] text-[#5F7361] leading-tight mt-0.5 font-semibold">
                      We can knock up to <strong className="text-[#1E3523]">₦{rentReliefAmount.toLocaleString()}</strong> off your taxable income as rent relief. More money in your pocket!
                    </p>
                  </div>
                </div>
              )}

              <button
                onClick={() => { haptic(); handleNext(); }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all mt-2 cursor-pointer"
              >
                Continue
              </button>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 6 — PENSION
          ══════════════════════════════════════════════════════ */}
          {step === 'pension' && (
            <motion.div
              key="pension"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="space-y-1 text-center">
                <h2 className="text-xl font-bold text-slate-900">Do you save with a pension fund?</h2>
                <p className="text-xs text-slate-500 font-medium">Pension contributions are 100% tax-free — good for you! 🙌</p>
              </div>

              {/* Yes / No cards */}
              <div className="grid grid-cols-2 gap-3.5">
                <button
                  onClick={() => { haptic(); setIsPensionContributor(true); }}
                  className={`p-5 rounded-2xl border text-center font-bold text-xs transition-all cursor-pointer ${
                    isPensionContributor
                      ? 'bg-[#EEF1EC] border-[#1E3523] text-[#1E3523]'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="text-2xl block mb-2">✅</span>
                  Yes, I contribute to a pension
                </button>
                <button
                  onClick={() => { haptic(); setIsPensionContributor(false); setPensionContribution(0); }}
                  className={`p-5 rounded-2xl border text-center font-bold text-xs transition-all cursor-pointer ${
                    !isPensionContributor
                      ? 'bg-[#EEF1EC] border-[#1E3523] text-[#1E3523]'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="text-2xl block mb-2">❌</span>
                  No pension yet
                </button>
              </div>

              {isPensionContributor && (
                <>
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4 shadow-sm">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h4 className="text-xs font-bold text-slate-800">Is it a PenCom-approved pension fund?</h4>
                        <p className="text-[9px] text-[#5F7361] leading-tight mt-0.5 font-semibold">
                          Approved funds like Stanbic IBTC Pensions, Leadway Pensure etc. make your savings 100% tax-exempt.
                        </p>
                      </div>
                      <Toggle checked={isPraCompliant} onChange={setIsPraCompliant} />
                    </div>
                  </div>

                  <CurrencyInput
                    label="How much do you put into pension per year? (₦)"
                    placeholder="e.g. 600,000"
                    value={pensionContribution}
                    onChange={setPensionContribution}
                  />

                  {pensionReliefEligibility && isPraCompliant && (
                    <div className="p-4 bg-[#EEF1EC] border border-[#1E3523]/10 text-[#1E3523] text-xs rounded-2xl flex gap-3 items-center">
                      <span className="text-2xl shrink-0">💡</span>
                      <div>
                        <h4 className="font-bold">Tax savings found!</h4>
                        <p className="text-[10px] text-[#5F7361] leading-tight mt-0.5 font-semibold">
                          Since you contribute to a PenCom fund, we can deduct{' '}
                          <strong className="text-[#1E3523]">₦{pensionContribution.toLocaleString()}</strong> from your taxable income. That saves you roughly{' '}
                          <strong className="text-[#1E3523]">₦{pensionSavingsEstimate.toLocaleString()}</strong> in taxes yearly!
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}

              <button
                onClick={() => { haptic(); handleNext(); }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all mt-2 cursor-pointer"
              >
                Continue
              </button>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 7 — BANK INTRO
          ══════════════════════════════════════════════════════ */}
          {step === 'bank_intro' && (
            <motion.div
              key="bank_intro"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="text-center space-y-3">
                <div className="w-16 h-16 bg-[#EEF1EC] rounded-full flex items-center justify-center text-[#1E3523] mx-auto border border-[#1E3523]/10 shadow-sm">
                  <span className="text-3xl">🏦</span>
                </div>
                <h2 className="text-2xl font-black tracking-tight text-slate-900">Want to connect your bank?</h2>
                <p className="text-xs text-[#5F7361] leading-relaxed max-w-sm mx-auto font-semibold">
                  When you connect your bank, NTAX can automatically track your income, expenses, and calculate VAT for you. It's read-only — we can never move your money.
                </p>
              </div>

              <div className="bg-white border border-[#1E3523]/5 rounded-2xl p-5 space-y-3.5 shadow-sm">
                {[
                  { icon: <ShieldCheck className="w-4 h-4 text-[#1E3523]" />, text: 'Read-only access: We can only see transactions, never move your money.' },
                  { icon: <ShieldCheck className="w-4 h-4 text-[#1E3523]" />, text: 'Super secure: We connect via Mono, trusted by top Nigerian fintech companies.' },
                  { icon: <ShieldCheck className="w-4 h-4 text-[#1E3523]" />, text: 'You\'re in control: Unlink your bank anytime from Settings with one click.' },
                ].map(({ icon, text }, i) => (
                  <div key={i} className="flex gap-3 items-center">
                    {icon}
                    <span className="text-[11px] text-slate-700 font-semibold">{text}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => { haptic(); handleNext(); }}
                  className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Yes, connect my bank 🔒
                </button>
                <button
                  onClick={() => { haptic(); handleSkipBank(); }}
                  className="w-full py-3 border border-[#1E3523]/10 hover:bg-[#1E3523]/5 text-[#5F7361] font-bold rounded-2xl transition-all cursor-pointer text-xs"
                >
                  I'll add my transactions manually
                </button>
              </div>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 8 — MONO CONNECT (Simulated)
          ══════════════════════════════════════════════════════ */}
          {step === 'mono_connect' && (
            <motion.div
              key="mono_connect"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="bg-white border border-slate-200 rounded-3xl p-6 relative max-w-sm mx-auto shadow-xl space-y-6 text-slate-900"
            >
              {/* Mono header */}
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 bg-[#1E3523] rounded-md flex items-center justify-center text-[10px] font-black text-white">m</span>
                  <span className="text-xs font-bold text-slate-900 tracking-wide">mono</span>
                </div>
                <span className="text-[9px] text-[#1E3523] bg-[#EEF1EC] px-2.5 py-0.5 rounded-full font-bold">Secure Link</span>
              </div>

              <div className="text-center space-y-3">
                <div className="w-12 h-12 bg-[#EEF1EC] rounded-full flex items-center justify-center text-[#1E3523] mx-auto border border-[#1E3523]/10 shadow-sm">
                  <ShieldCheck className="w-6 h-6 text-[#1E3523]" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">Secure Bank Connection</h3>
                <p className="text-[10px] text-[#5F7361] font-semibold leading-relaxed">
                  We use Mono to link your bank account. This is completely secure and read-only.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => { haptic(); openMonoConnect(); }}
                  className="w-full py-3 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-xl text-xs cursor-pointer transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <span>Launch Secure Bank Link</span>
                  <span>🔒</span>
                </button>
                
                <button
                  onClick={() => { haptic(); handleSkipBank(); }}
                  className="w-full py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold rounded-xl text-[11px] cursor-pointer transition-all"
                >
                  Skip and add manually
                </button>
              </div>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 9 — MANUAL ALT
          ══════════════════════════════════════════════════════ */}
          {step === 'manual_alt' && (
            <motion.div
              key="manual_alt"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="text-center space-y-3">
                <div className="w-16 h-16 bg-[#EEF1EC] rounded-full flex items-center justify-center text-[#1E3523] mx-auto border border-[#1E3523]/10 shadow-sm">
                  <span className="text-3xl">📝</span>
                </div>
                <h2 className="text-2xl font-black tracking-tight text-slate-900">No problem! You can add transactions manually</h2>
                <p className="text-xs text-[#5F7361] leading-relaxed max-w-sm mx-auto font-semibold">
                  You can always connect your bank later. For now, you can add your sales and expenses one by one — no stress!
                </p>
              </div>

              <div className="bg-white border border-[#1E3523]/5 rounded-2xl p-5 space-y-3.5 shadow-sm">
                {[
                  'You\'ll enter your sales and expenses yourself — easy!',
                  'We\'ll still calculate your taxes and send you deadline alerts so you don\'t get fined.',
                  'You can connect your bank anytime from Settings when you\'re ready.',
                ].map((text, i) => (
                  <div key={i} className="flex gap-3 items-start">
                    <CheckCircleIcon className="w-4 h-4 text-[#1E3523] mt-0.5 shrink-0" />
                    <span className="text-[11px] text-slate-700 font-semibold">{text}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => { haptic(); handleNext(); }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Got it, let's continue <ChevronRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════════════
              STEP 10 — SUMMARY
          ══════════════════════════════════════════════════════ */}
          {step === 'summary' && (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="text-center space-y-2">
                <span className="text-4xl block">🎉</span>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">All done! Your tax profile is ready</h2>
                <p className="text-xs text-[#5F7361] leading-relaxed font-semibold">
                  Here's a quick summary of what we've set up for you:
                </p>
              </div>

              {/* Business overview */}
              <div className="bg-white border border-[#1E3523]/5 rounded-2xl p-5 space-y-3 shadow-sm">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Your Business</span>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 font-semibold">Business name</span>
                  <span className="text-xs font-bold text-slate-800">{businessName || user?.name || '—'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 font-semibold">Business type</span>
                  <span className="text-xs font-bold text-slate-800">{taxpayerType}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 font-semibold">Annual sales / income</span>
                  <span className="text-xs font-bold text-slate-800 font-mono">₦{turnover.toLocaleString()}</span>
                </div>
              </div>

              {/* Active taxes */}
              <div className="bg-white border border-[#1E3523]/5 rounded-2xl p-5 space-y-3 shadow-sm">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Your Taxes</span>

                {/* VAT */}
                <div className="flex justify-between items-center py-1 border-b border-slate-100">
                  <span className="text-xs text-slate-700 font-bold">VAT (Value Added Tax)</span>
                  {turnover >= VAT_THRESHOLD ? (
                    <div className="text-right">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[9px] text-amber-700 font-bold block">Active ⚠️</span>
                      <span className="text-[9px] text-slate-500 font-mono">~₦{monthlyVAT.toLocaleString()}/mo</span>
                    </div>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[9px] text-[#5F7361] font-bold">Exempt ✅</span>
                  )}
                </div>

                {/* CIT */}
                {taxpayerType === 'Limited Company' && (
                  <div className="flex justify-between items-center py-1 border-b border-slate-100">
                    <span className="text-xs text-slate-700 font-bold">Company Tax (CIT)</span>
                    {turnover >= VAT_THRESHOLD || isProfessionalServices ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[9px] text-amber-700 font-bold">
                        Active ({isProfessionalServices ? 'Services' : currentTaxClass.rate})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[9px] text-[#5F7361] font-bold">Exempt ✅</span>
                    )}
                  </div>
                )}

                {/* PAYE */}
                <div className="flex justify-between items-center py-1 border-b border-slate-100">
                  <span className="text-xs text-slate-700 font-bold">Staff Tax (PAYE)</span>
                  {employeesCount > 0 ? (
                    <div className="text-right">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[9px] text-amber-700 font-bold block">Active ⚠️</span>
                      {monthlyPAYE > 0 && <span className="text-[9px] text-slate-500 font-mono">~₦{monthlyPAYE.toLocaleString()}/mo</span>}
                    </div>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[9px] text-[#5F7361] font-bold">No staff</span>
                  )}
                </div>

                {/* Stamp Duty */}
                <div className="flex justify-between items-center py-1">
                  <span className="text-xs text-slate-700 font-bold">Stamp Duty on Transfers</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EEF1EC] border border-[#1E3523]/10 text-[9px] text-[#1E3523] font-bold">₦50/transfer</span>
                </div>
              </div>

              {/* Reliefs */}
              {(rentReliefEligibility || pensionReliefEligibility) && (
                <div className="bg-[#EEF1EC] border border-[#1E3523]/10 text-[#1E3523] text-xs rounded-2xl p-4 space-y-2.5 shadow-sm">
                  <span className="text-[10px] font-black text-[#1E3523] uppercase tracking-wider block">💰 Money you can save</span>
                  <div className="space-y-1.5 font-bold text-slate-700">
                    {rentReliefEligibility && (
                      <div className="flex justify-between items-center">
                        <span className="text-[#5F7361] text-[10px]">Rent relief deduction:</span>
                        <span className="font-mono text-[#1E3523]">₦{rentReliefAmount.toLocaleString()}</span>
                      </div>
                    )}
                    {pensionReliefEligibility && isPraCompliant && (
                      <div className="flex justify-between items-center">
                        <span className="text-[#5F7361] text-[10px]">Pension savings deduction:</span>
                        <span className="font-mono text-[#1E3523]">₦{pensionContribution.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Bank status */}
              <div className="bg-white border border-[#1E3523]/5 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                <div>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Bank Account</span>
                  <span className="text-xs text-slate-700 font-semibold mt-1 block">
                    {bankConnected ? `✅ Connected: ${connectedBankName}` : '📝 Manual entry mode (no bank linked)'}
                  </span>
                </div>
                <HomeIcon className="w-5 h-5 text-slate-400" />
              </div>

              <button
                onClick={() => {
                  haptic();
                  updateOnboarding({
                    taxpayerType, businessName, industry, cacStatus,
                    isProfessionalServices, isAgricultural, employeesCount,
                    turnover, fixedAssets, monthlyExpenses, payrollEstimate,
                    annualRent, hasMortgage, isOwnerOccupied,
                    isPensionContributor, isPraCompliant, pensionContribution,
                    bankConnected, connectedBankName,
                  });
                  completeOnboarding();
                  onFinish?.();
                }}
                className="w-full py-3.5 bg-[#1E3523] hover:bg-[#142418] text-white font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                View my tax dashboard <ChevronRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="px-6 py-5 border-t border-[#1E3523]/5 bg-white/40 text-center text-[10px] text-[#5F7361]/80 font-bold">
        © 2026 NTAX. All information is private and secure. Advisory only, not legal tax advice.
      </footer>
    </div>
  );
}
