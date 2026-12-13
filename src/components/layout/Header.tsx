import type { ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { useMobileNav, useWorkspace } from '../../context/hooks';

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function Header({ title, subtitle, action }: HeaderProps) {
  const { openMobileNav } = useMobileNav();
  const { currentUser } = useWorkspace();

  return (
    <header className="flex items-center gap-4 px-6 py-4 bg-white border-b border-surface-200 flex-shrink-0">
      {/* Mobile hamburger */}
      <button
        onClick={openMobileNav}
        className="md:hidden mr-1 p-2 rounded-lg hover:bg-surface-100 transition-colors"
        aria-label="Open navigation"
      >
        <Menu className="w-5 h-5 text-surface-600" />
      </button>

      {/* Page title */}
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-semibold text-surface-900 leading-tight truncate">{title}</h1>
        {subtitle && <p className="text-xs text-surface-500 mt-0.5 truncate">{subtitle}</p>}
      </div>

      {/* Actions & Active Local Operator */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {action}

        <div
          className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-surface-200"
          title={`Local session operator: ${currentUser.name}`}
        >
          <Avatar user={currentUser} size="sm" showOnline />
          <div className="leading-tight">
            <div className="text-xs font-semibold text-surface-800">{currentUser.name}</div>
            <div className="text-[11px] text-surface-400">{currentUser.team}</div>
          </div>
        </div>
      </div>
    </header>
  );
}
