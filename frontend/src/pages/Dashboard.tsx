import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const firstName = (user?.name || 'Adeola Kolade').trim().split(/\s+/)[0] || 'Adeola';
  const dashboardUrl = `/dashboard.html?name=${encodeURIComponent(firstName)}&fullName=${encodeURIComponent(user?.name || 'Adeola Kolade')}&email=${encodeURIComponent(user?.email || 'user@example.com')}`;

  return (
    <div className="w-screen h-screen overflow-hidden bg-white">
      <iframe
        src={dashboardUrl}
        className="w-full h-full border-0"
        title="TailAdmin Dashboard"
      />
    </div>
  );
}
