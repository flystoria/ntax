import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../utils/supabase';
import { useAuth, routeAfterAuthentication } from '../context/AuthContext';
import { ExclamationTriangleIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

export default function AuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const { hydrateAuthenticatedUser } = useAuth();

  const [status, setStatus] = useState<'processing' | 'error'>('processing');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusText, setStatusText] = useState('Verifying your credentials...');
  const hasExecutedRef = useRef(false);

  useEffect(() => {
    if (hasExecutedRef.current) return;
    hasExecutedRef.current = true;

    const processAuth = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const code = searchParams.get('code');
        const oauthError = searchParams.get('error_description') || searchParams.get('error');

        // Check hash parameters for legacy implicit flow or mobile redirects
        const hash = window.location.hash.startsWith('#')
          ? window.location.hash.substring(1)
          : window.location.hash;
        const hashParams = new URLSearchParams(hash);
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const hashError = hashParams.get('error_description') || hashParams.get('error');

        if (oauthError || hashError) {
          const rawErr = oauthError || hashError || 'Authentication failed';
          setStatus('error');
          setErrorMessage(decodeURIComponent(rawErr.replace(/\+/g, ' ')));
          return;
        }

        // 1. If we have a PKCE authorization code, exchange it for a session
        if (code) {
          setStatusText('Exchanging authorization token with Supabase...');
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.error('Code exchange failed:', exchangeError);
            setStatus('error');
            setErrorMessage(exchangeError.message || 'Failed to exchange authentication token.');
            return;
          }

          if (data?.session) {
            setStatusText('Setting up your NTAX workspace...');
            const profile = await hydrateAuthenticatedUser(data.session);
            // Clean sensitive parameters from browser history
            window.history.replaceState(null, '', window.location.pathname);
            const destination = routeAfterAuthentication(profile);
            navigate(destination, { replace: true });
            return;
          }
        }

        // 2. If we have hash access tokens (implicit flow fallback)
        if (accessToken && refreshToken) {
          setStatusText('Restoring authenticated session...');
          const { data, error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError) {
            console.error('Session restore failed:', sessionError);
            setStatus('error');
            setErrorMessage(sessionError.message || 'Failed to establish session from tokens.');
            return;
          }

          if (data?.session) {
            setStatusText('Setting up your NTAX workspace...');
            const profile = await hydrateAuthenticatedUser(data.session);
            window.history.replaceState(null, '', window.location.pathname);
            const destination = routeAfterAuthentication(profile);
            navigate(destination, { replace: true });
            return;
          }
        }

        // 3. Fallback: check if an active session already exists
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session) {
          setStatusText('Loading profile...');
          const profile = await hydrateAuthenticatedUser(sessionData.session);
          window.history.replaceState(null, '', window.location.pathname);
          const destination = routeAfterAuthentication(profile);
          navigate(destination, { replace: true });
          return;
        }

        // No code, no token, and no active session
        setStatus('error');
        setErrorMessage('No valid authentication token or code was found in the callback request.');
      } catch (err: any) {
        console.error('Unexpected auth callback error:', err);
        setStatus('error');
        setErrorMessage(err?.message || 'An unexpected error occurred while completing authentication.');
      }
    };

    void processAuth();
  }, [hydrateAuthenticatedUser, navigate, location]);

  return (
    <div className="fixed inset-0 bg-[#050509] flex items-center justify-center p-4 z-50 overflow-hidden font-sans">
      {/* Background radial glow orbs matching NTAX theme */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute -top-32 -left-32 w-96 h-96 rounded-full blur-[100px] opacity-40"
          style={{ background: 'radial-gradient(ellipse, #563047 0%, #33203d 40%, transparent 75%)' }}
        />
        <div
          className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full blur-[100px] opacity-40"
          style={{ background: 'radial-gradient(ellipse, #8a5064 0%, #563047 40%, transparent 75%)' }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl p-8 sm:p-10 shadow-2xl border border-black/5 text-center flex flex-col items-center">
        {/* Brand Header */}
        <div className="flex items-center gap-2 mb-6">
          <div className="w-8 h-8 rounded-lg bg-[#111111] flex items-center justify-center text-white font-bold text-sm">
            N
          </div>
          <span className="font-extrabold text-xl tracking-tight text-[#111111]">NTAX</span>
        </div>

        {status === 'processing' ? (
          <>
            <div className="relative w-14 h-14 mb-6 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-slate-100" />
              <div className="absolute inset-0 rounded-full border-4 border-slate-900 border-t-transparent animate-spin" />
            </div>

            <h2 className="text-xl font-bold text-slate-900 mb-2">Authenticating</h2>
            <p className="text-xs text-slate-500 mb-6 max-w-xs">{statusText}</p>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Secure OAuth Handshake</span>
            </div>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 mb-6">
              <ExclamationTriangleIcon className="w-7 h-7" />
            </div>

            <h2 className="text-xl font-bold text-slate-900 mb-2">Authentication Failed</h2>
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3 mb-6 w-full text-left font-mono break-words leading-relaxed">
              {errorMessage || 'Unable to complete sign-in.'}
            </p>

            <div className="w-full flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/?auth=login', { replace: true })}
                className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <ArrowPathIcon className="w-4 h-4" />
                <span>Return to Sign In</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/', { replace: true })}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-xs font-semibold transition-all"
              >
                Back to Homepage
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
