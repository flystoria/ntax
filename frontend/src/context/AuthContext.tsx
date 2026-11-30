import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../utils/supabase';

export interface UserProfile {
  id?: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  profilePicture?: string;
  taxpayerType: 'Individual' | 'Sole Trader' | 'Limited Company' | 'Partnership';
  state: string;
  businessName?: string;
  industry?: string;
  cacStatus?: 'Registered' | 'Unregistered';
  isProfessionalServices?: boolean;
  isAgricultural?: boolean;
  employeesCount?: number;
  turnover?: number;
  fixedAssets?: number;
  monthlyExpenses?: number;
  payrollEstimate?: number;
  annualRent?: number;
  hasMortgage?: boolean;
  isOwnerOccupied?: boolean;
  isPensionContributor?: boolean;
  isPraCompliant?: boolean;
  pensionContribution?: number;
  bankConnected?: boolean;
  connectedBankName?: string | null;
  bankDisconnected?: boolean;
  isDemo?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  isLoading: boolean;
  isDemo: boolean;
  error: string | null;
  hydrateAuthenticatedUser: (session: any) => Promise<UserProfile | null>;
  login: (emailOrUsername: string, password: string) => Promise<boolean>;
  register: (
    username: string,
    email: string,
    password: string,
    taxpayerType: string
  ) => Promise<{ ok: boolean; requiresVerification: boolean; error?: string }>;
  loginWithGoogle: () => Promise<void>;
  verifyEmailOtp: (email: string, token: string) => Promise<boolean>;
  resendVerificationEmail: (email: string) => Promise<boolean>;
  loginAsDemo: () => void;
  loginAsCustom: (name: string, email: string, taxpayerType: UserProfile['taxpayerType'], customState?: string) => void;
  logout: () => void;
  deleteAccountAndReset: () => Promise<boolean>;
  resetOnboarding: (newTaxpayerType?: UserProfile['taxpayerType']) => Promise<void>;
  updateOnboarding: (data: Partial<UserProfile>) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  connectBank: (bankName: string) => void;
  disconnectBank: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SESSION_KEY = 'ntax_session';

export const routeAfterAuthentication = (profile: any): string => {
  const isOnboarded = profile?.is_onboarded === true || profile?.isOnboarded === true;
  return isOnboarded ? '/' : '/?onboarding=true';
};

function mapProfileToUserProfile(p: any): UserProfile {
  return {
    id: p.id,
    name: p.name || '',
    email: p.email || '',
    phone: p.phone || '',
    taxpayerType: (p.taxpayer_type || 'Individual') as UserProfile['taxpayerType'],
    state: p.state || '',
    businessName: p.business_name || '',
    industry: p.industry || 'Services',
    cacStatus: (p.cac_status || 'Unregistered') as UserProfile['cacStatus'],
    isProfessionalServices: p.is_professional_services || false,
    isAgricultural: p.is_agricultural || false,
    employeesCount: p.employee_count || 0,
    turnover: Number(p.annual_turnover || 0),
    monthlyExpenses: Number(p.monthly_expenses || 0),
    annualRent: Number(p.annual_rent || 0),
    hasMortgage: p.has_mortgage || false,
    isOwnerOccupied: p.is_owner_occupied || false,
    isPensionContributor: p.is_pension_contributor || false,
    pensionContribution: Number(p.pension_contribution || 0),
    bankConnected: p.bank_connected || false,
    connectedBankName: p.connected_bank_name || null,
    bankDisconnected: p.bank_disconnected || false,
    isDemo: false,
  };
}

function mapUserProfileToProfile(u: Partial<UserProfile>): any {
  const p: any = {};
  if (u.name !== undefined) p.name = u.name;
  if (u.email !== undefined) p.email = u.email;
  if (u.phone !== undefined) p.phone = u.phone;
  if (u.businessName !== undefined) p.business_name = u.businessName;
  if (u.taxpayerType !== undefined) p.taxpayer_type = u.taxpayerType;
  if (u.state !== undefined) p.state = u.state;
  if (u.industry !== undefined) p.industry = u.industry;
  if (u.cacStatus !== undefined) p.cac_status = u.cacStatus;
  if (u.isProfessionalServices !== undefined) p.is_professional_services = u.isProfessionalServices;
  if (u.isAgricultural !== undefined) p.is_agricultural = u.isAgricultural;
  if (u.employeesCount !== undefined) p.employee_count = u.employeesCount;
  if (u.turnover !== undefined) p.annual_turnover = u.turnover;
  if (u.monthlyExpenses !== undefined) p.monthly_expenses = u.monthlyExpenses;
  if (u.annualRent !== undefined) p.annual_rent = u.annualRent;
  if (u.hasMortgage !== undefined) p.has_mortgage = u.hasMortgage;
  if (u.isOwnerOccupied !== undefined) p.is_owner_occupied = u.isOwnerOccupied;
  if (u.isPensionContributor !== undefined) p.is_pension_contributor = u.isPensionContributor;
  if (u.pensionContribution !== undefined) p.pension_contribution = u.pensionContribution;
  if (u.bankConnected !== undefined) p.bank_connected = u.bankConnected;
  if (u.connectedBankName !== undefined) p.connected_bank_name = u.connectedBankName;
  if (u.bankDisconnected !== undefined) p.bank_disconnected = u.bankDisconnected;
  return p;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isOnboarded, setIsOnboarded] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const setDemoUser = () => {
    const demo: UserProfile = {
      id: 'demo-user-id',
      name: 'Apex Tech Solutions Ltd',
      email: 'demo@ntax.ng',
      phone: '+234 812 345 6789',
      taxpayerType: 'Limited Company',
      state: 'Lagos',
      businessName: 'Apex Tech Solutions',
      industry: 'Software & Technology Services',
      cacStatus: 'Registered',
      isProfessionalServices: true,
      isAgricultural: false,
      employeesCount: 14,
      turnover: 28500000,
      fixedAssets: 8000000,
      monthlyExpenses: 1500000,
      payrollEstimate: 850000,
      annualRent: 2400000,
      hasMortgage: false,
      isOwnerOccupied: false,
      isPensionContributor: true,
      isPraCompliant: true,
      pensionContribution: 450000,
      bankConnected: true,
      connectedBankName: 'Guaranty Trust Bank (GTBank)',
      bankDisconnected: false,
      isDemo: true,
    };
    setUser(demo);
    setIsDemo(true);
    setIsAuthenticated(true);
    setIsOnboarded(true);
    setError(null);
  };

  /**
   * Reusable user hydration function.
   * Receives a Supabase session, queries the profile, creates it if missing,
   * and sets state. Authoritative over Supabase profile data.
   */
  const hydrateAuthenticatedUser = async (session: any): Promise<UserProfile | null> => {
    if (!session?.user) {
      const localSession = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (localSession?.isDemo) {
        setDemoUser();
        return null;
      }
      setUser(null);
      setIsAuthenticated(false);
      setIsOnboarded(false);
      setIsDemo(false);
      localStorage.removeItem(SESSION_KEY);
      return null;
    }

    if (session.user.email === 'demo@ntax.ng') {
      setDemoUser();
      return user;
    }

    try {
      // 1. Query existing profile from Supabase
      const { data: profile, error: queryError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();

      if (queryError && queryError.code !== 'PGRST116') {
        console.warn('Profile query error during hydration:', queryError);
      }

      if (profile) {
        const userProfile = mapProfileToUserProfile(profile);
        setUser(userProfile);
        setIsAuthenticated(true);
        setIsOnboarded(Boolean(profile.is_onboarded));
        setIsDemo(false);
        // Store only non-sensitive UI session metadata locally
        localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            email: session.user.email,
            name: profile.name || userProfile.name,
            taxpayerType: profile.taxpayer_type || userProfile.taxpayerType,
            state: profile.state || userProfile.state,
            isOnboarded: Boolean(profile.is_onboarded),
            isDemo: false,
          })
        );
        return userProfile;
      }

      // 2. Profile does not exist yet -> Create profile in Supabase
      const meta = session.user.user_metadata || {};
      const fallbackName = meta.name || meta.full_name || session.user.email?.split('@')[0] || 'User';
      const fallbackType = meta.taxpayer_type || 'Individual';
      const fallbackState = meta.state || 'Lagos';

      const initialProfile = {
        id: session.user.id,
        email: session.user.email || '',
        name: fallbackName,
        taxpayer_type: fallbackType,
        state: fallbackState,
        is_onboarded: false,
      };

      const { data: createdProfile, error: upsertError } = await supabase
        .from('profiles')
        .upsert(initialProfile)
        .select('*')
        .maybeSingle();

      if (upsertError) {
        console.warn('Profile upsert warning during hydration:', upsertError);
      }

      const activeRecord = createdProfile || initialProfile;
      const userProfile = mapProfileToUserProfile(activeRecord);
      setUser(userProfile);
      setIsAuthenticated(true);
      setIsOnboarded(false);
      setIsDemo(false);
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          email: session.user.email,
          name: activeRecord.name,
          taxpayerType: activeRecord.taxpayer_type,
          state: activeRecord.state,
          isOnboarded: false,
          isDemo: false,
        })
      );
      return userProfile;
    } catch (err) {
      console.error('Failed to hydrate authenticated user:', err);
      return null;
    }
  };

  // Listen to session & auth changes without blocking auth lock
  useEffect(() => {
    let isMounted = true;

    const checkSession = async () => {
      // If currently on /auth/callback, allow AuthCallback page to process code exchange exclusively
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/callback')) {
        if (isMounted) setIsLoading(false);
        return;
      }

      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          console.warn('Initial session check error:', sessionError);
        }

        if (session?.user) {
          await hydrateAuthenticatedUser(session);
          if (isMounted) setIsLoading(false);
          return;
        }

        // Check if previously logged in as demo
        const localSession = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
        if (localSession?.isDemo) {
          setDemoUser();
        } else {
          setUser(null);
          setIsAuthenticated(false);
          setIsOnboarded(false);
          setIsDemo(false);
        }
      } catch (e) {
        console.warn('Initial session check error:', e);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void checkSession();

    // Decoupled onAuthStateChange: does not perform direct async db queries inside the callback
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/callback')) {
        return;
      }
      setTimeout(() => {
        void hydrateAuthenticatedUser(session);
      }, 0);
    });

    const handleMsg = (e: MessageEvent) => {
      if (e.data?.type === 'NTAX_SIGNOUT') {
        logout();
      } else if (e.data?.type === 'NTAX_DELETE_ACCOUNT') {
        void deleteAccountAndReset();
      } else if (e.data?.type === 'NTAX_RESET_ONBOARDING') {
        void resetOnboarding(e.data?.taxpayerType);
      }
    };
    window.addEventListener('message', handleMsg);

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      window.removeEventListener('message', handleMsg);
    };
  }, []);

  const login = async (emailOrUsername: string, password: string): Promise<boolean> => {
    setError(null);
    const cleanIdentifier = emailOrUsername.trim().toLowerCase();

    if (cleanIdentifier === 'demo@ntax.ng' || cleanIdentifier === 'demo' || cleanIdentifier === 'demo@ntax') {
      loginAsDemo();
      return true;
    }

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: emailOrUsername.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return false;
      }

      if (data?.session) {
        await hydrateAuthenticatedUser(data.session);
        return true;
      }

      setError('Login failed. Please verify your credentials.');
      return false;
    } catch (err: any) {
      console.warn('Supabase sign-in error:', err);
      const msg = err?.message || 'A network error occurred while logging in. Please try again.';
      setError(msg);
      return false;
    }
  };

  const register = async (
    username: string,
    email: string,
    password: string,
    taxpayerType: string
  ): Promise<{ ok: boolean; requiresVerification: boolean; error?: string }> => {
    setError(null);
    const cleanEmail = email.trim();
    const cleanName = username.trim();

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            name: cleanName,
            taxpayer_type: taxpayerType,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return { ok: false, requiresVerification: false, error: signUpError.message };
      }

      if (!data?.user) {
        const msg = 'Registration failed. Please try again.';
        setError(msg);
        return { ok: false, requiresVerification: false, error: msg };
      }

      // Check if user already exists (Supabase returns an empty identities array for existing users when confirmations are on)
      if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        const msg = 'An account with this email already exists. Please sign in instead.';
        setError(msg);
        return { ok: false, requiresVerification: false, error: msg };
      }

      // If data.session === null -> email confirmation is required
      if (data.session === null) {
        return { ok: true, requiresVerification: true };
      }

      // If session exists directly (e.g. auto-confirmed)
      await hydrateAuthenticatedUser(data.session);
      return { ok: true, requiresVerification: false };
    } catch (err: any) {
      console.error('Registration network error:', err);
      const msg = err?.message || 'Network error occurred during registration. Please check your connection and try again.';
      setError(msg);
      return { ok: false, requiresVerification: false, error: msg };
    }
  };

  const loginWithGoogle = async (): Promise<void> => {
    setError(null);
    try {
      const redirectUrl = `${window.location.origin}/auth/callback`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        throw oauthError;
      }
    } catch (err: any) {
      console.error('Google OAuth sign-in error:', err);
      setError(err?.message || 'Google sign-in could not be initiated.');
      throw err;
    }
  };

  const verifyEmailOtp = async (email: string, token: string): Promise<boolean> => {
    setError(null);
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type: 'signup',
      });

      if (verifyError) {
        const { data: retryData, error: retryError } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: token.trim(),
          type: 'email',
        });

        if (retryError) {
          setError(retryError.message);
          return false;
        }

        if (retryData?.session) {
          await hydrateAuthenticatedUser(retryData.session);
          return true;
        }
        return false;
      }

      if (data?.session) {
        await hydrateAuthenticatedUser(data.session);
        return true;
      }

      return false;
    } catch (err: any) {
      console.error('Error verifying email OTP:', err);
      setError(err?.message || 'Verification failed. Please check your code.');
      return false;
    }
  };

  const resendVerificationEmail = async (email: string): Promise<boolean> => {
    setError(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (resendError) {
        setError(resendError.message);
        return false;
      }
      return true;
    } catch (err: any) {
      console.error('Error resending verification email:', err);
      setError(err?.message || 'Failed to resend verification email.');
      return false;
    }
  };

  const loginAsDemo = () => {
    setDemoUser();
    localStorage.setItem(SESSION_KEY, JSON.stringify({ email: 'demo@ntax.ng', isDemo: true, name: 'Apex Tech Solutions Ltd', isOnboarded: true }));
  };

  const loginAsCustom = (name: string, email: string, taxpayerType: UserProfile['taxpayerType'], customState?: string) => {
    let resolvedState = customState || '';
    const customUser: UserProfile = {
      id: 'custom-user-id',
      name,
      email,
      phone: '',
      taxpayerType,
      state: resolvedState,
      businessName: name,
      industry: 'Services',
      cacStatus: 'Unregistered',
      isProfessionalServices: false,
      isAgricultural: false,
      employeesCount: 0,
      turnover: 0,
      fixedAssets: 0,
      monthlyExpenses: 0,
      payrollEstimate: 0,
      annualRent: 0,
      hasMortgage: false,
      isOwnerOccupied: false,
      isPensionContributor: false,
      isPraCompliant: false,
      pensionContribution: 0,
      bankConnected: false,
      connectedBankName: null,
      bankDisconnected: false,
      isDemo: false,
    };
    setUser(customUser);
    setIsDemo(false);
    setIsAuthenticated(true);
    setIsOnboarded(false);
    setError(null);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ email, isDemo: false, name, isOnboarded: false }));
  };

  const deleteAccountAndReset = async (): Promise<boolean> => {
    try {
      const activeUser = user;
      if (activeUser?.id && !isDemo) {
        try {
          await supabase.from('transactions').delete().eq('user_id', activeUser.id);
        } catch (_e) {}
        try {
          await supabase.from('profiles').delete().eq('id', activeUser.id);
        } catch (_e) {}
      }
      try {
        if (!isDemo) {
          await supabase.auth.signOut();
        }
      } catch (_e) {}

      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('ntax_session');
      localStorage.removeItem('ntax_session_profile');
      localStorage.removeItem('ntax_onboarded');
      localStorage.removeItem('ntax_user_tax_profile');
      localStorage.removeItem('ntax_registered_users');
      sessionStorage.clear();

      Object.keys(localStorage).forEach((key) => {
        const isProtected =
          key === 'ntax_profile_avatar' ||
          key === 'ntax_profile_avatar_v1' ||
          key === 'ntax_profile_v1' ||
          key.startsWith('ntax_avatar_');
        if ((key.startsWith('sb-') || key.includes('supabase') || key.startsWith('ntax_')) && !isProtected) {
          localStorage.removeItem(key);
        }
      });

      setUser(null);
      setIsAuthenticated(false);
      setIsOnboarded(false);
      setIsDemo(false);
      window.location.href = '/';
      return true;
    } catch (e: any) {
      console.error('Delete account error:', e);
      return false;
    }
  };

  const resetOnboarding = async (newTaxpayerType?: UserProfile['taxpayerType']): Promise<void> => {
    if (user?.id && !isDemo) {
      try {
        const updateData: any = { is_onboarded: false };
        if (newTaxpayerType) updateData.taxpayer_type = newTaxpayerType;
        await supabase.from('profiles').update(updateData).eq('id', user.id);
      } catch (_e) {}
    }
    if (newTaxpayerType && user) {
      setUser({ ...user, taxpayerType: newTaxpayerType });
    }
    setIsOnboarded(false);
    try {
      const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}');
      sess.isOnboarded = false;
      localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    } catch (_) {}
    window.location.href = '/';
  };

  const logout = async () => {
    try {
      if (!isDemo) {
        await supabase.auth.signOut();
      }
    } catch (_e) {}
    setUser(null);
    setIsAuthenticated(false);
    setIsOnboarded(false);
    setIsDemo(false);
    setError(null);
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('ntax_session');
      localStorage.removeItem('ntax_session_profile');
      localStorage.removeItem('ntax_onboarded');
      localStorage.removeItem('ntax_user_tax_profile');
      localStorage.removeItem('ntax_registered_users');
      sessionStorage.clear();
      Object.keys(localStorage).forEach((key) => {
        const isProtected =
          key === 'ntax_profile_avatar' ||
          key === 'ntax_profile_avatar_v1' ||
          key === 'ntax_profile_v1' ||
          key.startsWith('ntax_avatar_');
        if ((key.startsWith('sb-') || key.includes('supabase') || key.startsWith('ntax_')) && !isProtected) {
          localStorage.removeItem(key);
        }
      });
    } catch (_e) {}
    window.location.href = '/';
  };

  const updateOnboarding = async (data: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...data } : null));
    if (isDemo) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const p = mapUserProfileToProfile(data);
      const { error: updateError } = await supabase
        .from('profiles')
        .update(p)
        .eq('id', session.user.id);
      if (updateError) console.error('Failed to update Supabase profile:', updateError);
    }
  };

  const completeOnboarding = async () => {
    setIsOnboarded(true);
    try {
      localStorage.setItem('ntax_onboarded', 'true');
      const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}');
      sess.isOnboarded = true;
      localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    } catch (_) {}

    if (isDemo) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ is_onboarded: true })
        .eq('id', session.user.id);
      if (updateError) console.error('Failed to complete onboarding in Supabase:', updateError);
    }
  };

  const refreshProfile = async () => {
    if (isDemo) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      if (profile) {
        setUser(mapProfileToUserProfile(profile));
        setIsOnboarded(Boolean(profile.is_onboarded));
      }
    }
  };

  const connectBank = async (bankName: string) => {
    setUser((prev) =>
      prev ? { ...prev, bankConnected: true, connectedBankName: bankName, bankDisconnected: false } : null
    );
    if (isDemo) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { error: connectError } = await supabase
        .from('profiles')
        .update({
          bank_connected: true,
          connected_bank_name: bankName,
          bank_disconnected: false,
        })
        .eq('id', session.user.id);
      if (connectError) console.error('Failed to connect bank in Supabase:', connectError);
    }
  };

  const disconnectBank = async () => {
    setUser((prev) =>
      prev ? { ...prev, bankConnected: false, connectedBankName: null, bankDisconnected: true } : null
    );
    if (isDemo) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { error: disconnectError } = await supabase
        .from('profiles')
        .update({
          bank_connected: false,
          connected_bank_name: null,
          bank_disconnected: true,
        })
        .eq('id', session.user.id);
      if (disconnectError) console.error('Failed to disconnect bank in Supabase:', disconnectError);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isOnboarded,
        isLoading,
        isDemo,
        error,
        hydrateAuthenticatedUser,
        login,
        register,
        loginWithGoogle,
        verifyEmailOtp,
        resendVerificationEmail,
        loginAsDemo,
        loginAsCustom,
        logout,
        deleteAccountAndReset,
        resetOnboarding,
        updateOnboarding,
        completeOnboarding,
        refreshProfile,
        connectBank,
        disconnectBank,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
