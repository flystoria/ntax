import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './utils/api';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import AiAssistant from './pages/AiAssistant';
import AuthCallback from './pages/AuthCallback';

function AppContent() {
  const { isAuthenticated, isOnboarded, isLoading } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!isAuthenticated) return;
    api.post('/telemetry/events/', {
      event_name: 'page_view',
      feature: location.pathname === '/ai' ? 'ai' : 'dashboard',
      action: location.pathname || '/',
    }).catch(() => {
      // Usage tracking must never interrupt the application.
    });
  }, [isAuthenticated, location.pathname]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-[#F7F8FA] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  // 1. Not authenticated: show landing page / auth modal
  if (!isAuthenticated) {
    const isLogin = new URLSearchParams(location.search).get('auth') === 'login';
    return <Auth key="auth-logged-out" initialView={isLogin ? 'login' : 'welcome'} />;
  }

  // 2. Authenticated but profile is_onboarded = false: show onboarding wizard
  if (!isOnboarded) {
    return <Auth key="auth-onboarding" initialView="terms" />;
  }

  // 3. Authenticated and onboarded: render AI Workspace or Dashboard
  const isAiAssistant = location.pathname === '/ai' || new URLSearchParams(location.search).get('view') === 'ai';
  return isAiAssistant ? <AiAssistant /> : <Dashboard />;
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/ai" element={<AppContent />} />
          <Route path="*" element={<AppContent />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}
