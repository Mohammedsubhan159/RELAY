import { useState } from 'react';
import type { ReactNode } from 'react';
import { MobileNavContext } from './definitions';

export function MobileNavProvider({ children }: { children: ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <MobileNavContext.Provider
      value={{
        mobileNavOpen,
        openMobileNav: () => setMobileNavOpen(true),
        closeMobileNav: () => setMobileNavOpen(false),
      }}
    >
      {children}
    </MobileNavContext.Provider>
  );
}
