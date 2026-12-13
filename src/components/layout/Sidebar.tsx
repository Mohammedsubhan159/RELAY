import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  ArrowRightLeft,
  Users,
  ShieldAlert,
  Settings,
  ChevronLeft,
  ChevronRight,
  Zap,
  X,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { useMobileNav, useWorkspace } from '../../context/hooks';

const NAV_ITEMS = [
  { to: '/',          icon: LayoutDashboard, label: 'Dashboard'   },
  { to: '/tasks',     icon: CheckSquare,     label: 'Tasks'       },
  { to: '/handovers', icon: ArrowRightLeft,  label: 'Handovers'   },
  { to: '/risk',      icon: ShieldAlert,     label: 'Risk Engine' },
  { to: '/team',      icon: Users,           label: 'Team'        },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { mobileNavOpen, closeMobileNav } = useMobileNav();
  const { currentUser } = useWorkspace();

  const navItems = (isMobile: boolean) =>
    NAV_ITEMS.map(({ to, icon: Icon, label }) => {
      const isActive =
        to === '/'
          ? location.pathname === '/'
          : location.pathname.startsWith(to);

      return (
        <NavLink
          key={to}
          to={to}
          title={!isMobile && collapsed ? label : undefined}
          onClick={isMobile ? closeMobileNav : undefined}
          className={`
            flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
            transition-all duration-150 cursor-pointer
            ${!isMobile && collapsed ? 'justify-center px-0' : ''}
            ${isActive
              ? 'bg-brand-600 text-white'
              : 'text-surface-400 hover:bg-surface-800 hover:text-white'}
          `}
        >
          <Icon className="w-4 h-4 flex-shrink-0" />
          {(isMobile || !collapsed) && <span>{label}</span>}
        </NavLink>
      );
    });

  const settingsLink = (isMobile: boolean) => {
    const isActive = location.pathname.startsWith('/settings');
    return (
      <NavLink
        to="/settings"
        title={!isMobile && collapsed ? 'Settings' : undefined}
        onClick={isMobile ? closeMobileNav : undefined}
        className={`
          flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
          transition-all duration-150
          ${!isMobile && collapsed ? 'justify-center px-0' : ''}
          ${isActive
            ? 'bg-brand-600 text-white'
            : 'text-surface-400 hover:bg-surface-800 hover:text-white'}
        `}
      >
        <Settings className="w-4 h-4 flex-shrink-0" />
        {(isMobile || !collapsed) && <span>Settings</span>}
      </NavLink>
    );
  };

  const userDisplay = (isMobile: boolean) => (
    <div className={`flex items-center gap-3 px-3 py-2 ${!isMobile && collapsed ? 'justify-center px-0' : ''}`}>
      <Avatar user={currentUser} size="sm" showOnline />
      {(isMobile || !collapsed) && (
        <div className="min-w-0">
          <div className="text-xs font-medium text-white truncate">{currentUser.name}</div>
          <div className="text-xs text-surface-400 truncate">{currentUser.role}</div>
        </div>
      )}
    </div>
  );

  const logoSection = (isMobile: boolean) => (
    <div className={`flex items-center gap-3 px-4 py-5 border-b border-surface-700 ${!isMobile && collapsed ? 'justify-center px-0' : ''}`}>
      <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center flex-shrink-0">
        <Zap className="w-4 h-4 text-white" />
      </div>
      {(isMobile || !collapsed) && (
        <div>
          <div className="text-sm font-bold tracking-tight text-white">RELAY</div>
          <div className="text-xs text-surface-400">Handover Platform</div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar — hidden on mobile */}
      <aside
        className={`
          hidden md:flex flex-col bg-surface-900 text-white
          relative transition-all duration-300 ease-in-out flex-shrink-0
          ${collapsed ? 'w-16' : 'w-60'}
        `}
      >
        {logoSection(false)}

        <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
          {navItems(false)}
        </nav>

        <div className="px-2 pb-4 space-y-1 border-t border-surface-700 pt-3">
          {settingsLink(false)}
          {userDisplay(false)}
        </div>

        {/* Collapse toggle — desktop only */}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="absolute -right-3 top-7 w-6 h-6 bg-surface-700 hover:bg-surface-600 border border-surface-600 rounded-full flex items-center justify-center transition-colors duration-150 z-10"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed
            ? <ChevronRight className="w-3 h-3 text-surface-300" />
            : <ChevronLeft  className="w-3 h-3 text-surface-300" />}
        </button>
      </aside>

      {/* Mobile drawer — shown as overlay when mobileNavOpen */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-30 flex flex-col bg-surface-900 text-white w-60
          transition-transform duration-300 ease-in-out md:hidden
          ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Close button */}
        <div className="absolute top-4 right-4">
          <button
            onClick={closeMobileNav}
            aria-label="Close navigation"
            className="p-1 rounded-lg hover:bg-surface-700 transition-colors"
          >
            <X className="w-5 h-5 text-surface-300" />
          </button>
        </div>

        {logoSection(true)}

        <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
          {navItems(true)}
        </nav>

        <div className="px-2 pb-4 space-y-1 border-t border-surface-700 pt-3">
          {settingsLink(true)}
          {userDisplay(true)}
        </div>
      </aside>
    </>
  );
}
