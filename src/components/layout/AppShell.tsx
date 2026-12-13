import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { MockDataBanner } from '../ui/MockDataBanner';
import { MobileNavProvider } from '../../context/MobileNavContext';
import { useMobileNav } from '../../context/hooks';

interface AppShellProps {
  children: ReactNode;
}

function AppShellInner({ children }: AppShellProps) {
  const { mobileNavOpen, closeMobileNav } = useMobileNav();

  return (
    <div className="flex h-screen overflow-hidden bg-surface-50">
      {/* Backdrop overlay for mobile nav */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-20 md:hidden"
          onClick={closeMobileNav}
          aria-hidden="true"
        />
      )}

      <Sidebar />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <MockDataBanner />
        <main className="flex-1 overflow-hidden min-h-0">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell({ children }: AppShellProps) {
  return (
    <MobileNavProvider>
      <AppShellInner>{children}</AppShellInner>
    </MobileNavProvider>
  );
}
