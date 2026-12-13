import type { ReactNode } from 'react';
import { Bell, Search, Menu } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { MOCK_USERS } from '../../data/mock';
import { useMobileNav } from '../../context/MobileNavContext';

const ME = MOCK_USERS[0];

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function Header({ title, subtitle, action }: HeaderProps) {
  const { openMobileNav } = useMobileNav();

  return (
    <header className="flex items-center gap-4 px-6 py-4 bg-white border-b border-surface-200 flex-shrink-0">
      {/* Mobile hamburger */}
      <button
        onClick={openMobileNav}
        className="md:hidden mr-3 p-2 rounded-lg hover:bg-surface-100 transition-colors"
        aria-label="Open navigation"
      >
        <Menu className="w-5 h-5 text-surface-600" />
      </button>

      {/* Page title */}
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-semibold text-surface-900 leading-tight truncate">{title}</h1>
        {subtitle && <p className="text-xs text-surface-500 mt-0.5">{subtitle}</p>}
      </div>

      {/* Search */}
      <div className="relative hidden md:block">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-400" />
        <input
          type="text"
          placeholder="Search tasks, handovers…"
          aria-label="Search tasks and handovers"
          className="pl-9 pr-3 py-2 w-56 text-sm bg-surface-50 border border-surface-200 rounded-lg
                     focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500
                     placeholder:text-surface-400 transition-colors duration-150"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {action}

        {/* Notifications */}
        <button
          aria-label="Notifications"
          className="relative w-9 h-9 flex items-center justify-center rounded-lg hover:bg-surface-100 transition-colors duration-150"
        >
          <Bell className="w-4 h-4 text-surface-600" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
        </button>

        <Avatar user={ME} size="sm" showOnline />
      </div>
    </header>
  );
}
