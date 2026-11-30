import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  CircleUserRound,
  FileText,
  Folder,
  Grid2X2,
  Link2,
  ListTodo,
  Menu,
  MessageCircle,
  Moon,
  Search,
  ShoppingCart,
  UserRound,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { useState } from 'react';
import { NtaxChatApp } from '../components/agents/NtaxChatApp';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

const menuItems = [
  { label: 'Overview', icon: Grid2X2, href: '/' },
  { label: 'Tax Clarity', icon: BarChart3, href: '/tax-clarity.html' },
  { label: 'ntax ai', icon: CircleUserRound, href: '/?view=ai', active: true, badge: 'NEW' },
  { label: 'Tax Activity', icon: FileText, href: '/tax-activity.html' },
  { label: 'Transactions', icon: ShoppingCart, href: '/transactions.html' },
  { label: 'Tax Documents', icon: Folder, href: '/documents.html' },
  { label: 'Integrations', icon: Link2, href: '/integrations.html' },
  { label: 'Calendar', icon: CalendarDays, href: '/calendar.html' },
  { label: 'User Profile', icon: UserRound, href: '/profile.html' },
  { label: 'Task', icon: ListTodo, href: '/task-list.html' },
  { label: 'Maps', icon: Grid2X2, href: '/maps.html' },
];

export default function TailAdminAiWorkspace() {
  const { user, logout } = useAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const firstName = (user?.name || 'Adeola').trim().split(/\s+/)[0] || 'Adeola';

  return (
    <div
      className="flex h-screen min-h-0 overflow-hidden bg-[#f9fafb] text-[#1d2939]"
      style={{
        '--background': '0 0% 100%',
        '--foreground': '222 47% 11%',
        '--card': '0 0% 100%',
        '--border': '214 32% 91%',
      } as CSSProperties}
    >
      <aside className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-[min(17rem,calc(100vw-1rem))] shrink-0 flex-col border-r border-[#e4e7ec] bg-white shadow-xl transition-transform duration-200 lg:static lg:z-auto lg:w-[217px] lg:translate-x-0 lg:shadow-none',
        mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="flex h-[72px] items-center gap-2 border-b border-[#f0f1f3] px-4">
          <img src="/assets/ntax-logo-desktop.png" alt="NTAX" className="h-9 w-auto max-w-[142px] object-contain" />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-3 px-2 text-[10px] font-medium uppercase tracking-wide text-[#98a2b3]">Menu</p>
          <div className="space-y-1">
            {menuItems.map(({ label, icon: Icon, href, active, badge }) => (
              <a
                href={href}
                key={label}
                onClick={() => setMobileSidebarOpen(false)}
                className={`flex h-9 items-center gap-3 rounded-md px-3 text-[12px] ${
                  active ? 'bg-[#ecf2ff] font-medium text-[#465fff]' : 'text-[#344054]'
                }`}
              >
                <Icon className="size-[16px] shrink-0" strokeWidth={1.7} />
                <span className="truncate">{label}</span>
                {badge && <span className="ml-auto rounded-full bg-[#dcfae6] px-2 py-0.5 text-[9px] font-semibold text-[#039855]">{badge}</span>}
              </a>
            ))}
          </div>
          <p className="mb-3 mt-7 px-2 text-[10px] font-medium uppercase tracking-wide text-[#98a2b3]">Support</p>
          <a href="/chat.html" className="flex h-9 items-center gap-3 rounded-md px-3 text-[12px] text-[#344054] hover:bg-[#f1f5f9]"><MessageCircle className="size-[16px]" strokeWidth={1.7} />Chat Support</a>
        </nav>
      </aside>

      {mobileSidebarOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/20 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-[#e4e7ec] bg-white px-4 md:px-5">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileSidebarOpen(true)} className="grid size-8 place-items-center rounded-md border border-[#e4e7ec] text-[#667085] lg:hidden" aria-label="Open menu">
              <Menu className="size-4" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <img src="/assets/ntax-logo.png" alt="NTAX logo mark" className="size-7 object-contain" />
            </div>
            <div className="relative hidden w-[288px] sm:block">
              <Search className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-[#98a2b3]" />
              <input className="h-9 w-full rounded-md border border-[#e4e7ec] bg-white pl-9 pr-12 text-xs text-[#344054] outline-none placeholder:text-[#98a2b3] focus:border-[#98a2b3]" placeholder="Search or type command..." />
              <kbd className="absolute inset-y-0 right-2 my-auto flex h-5 items-center rounded border border-[#e4e7ec] px-1.5 text-[10px] text-[#98a2b3]">⌘K</kbd>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" className="grid size-9 place-items-center rounded-full border border-[#e4e7ec] text-[#667085]" aria-label="Toggle theme"><Moon className="size-4" /></button>
            <button type="button" className="relative grid size-9 place-items-center rounded-full border border-[#e4e7ec] text-[#667085]" aria-label="Notifications"><Bell className="size-4" /><span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[#f79009]" /></button>
            <button type="button" onClick={() => void logout()} className="flex items-center gap-2 text-xs font-medium text-[#344054]" title="Sign out">
              <div className="grid size-8 place-items-center rounded-full bg-[#101828] text-[11px] text-white">{firstName.slice(0, 2).toUpperCase()}</div>
              <span className="hidden sm:block">{firstName}</span>
              <ChevronDown className="size-3.5 text-[#667085]" />
            </button>
          </div>
        </header>
        <main className="min-h-0 flex-1 p-2 sm:p-3 md:p-4">
          <NtaxChatApp />
        </main>
      </section>
    </div>
  );
}
