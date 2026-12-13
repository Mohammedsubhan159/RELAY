import { createContext, useState, useContext } from 'react';
import type { ReactNode } from 'react';
import type { Handover } from '../types';
import { MOCK_HANDOVERS } from '../data/mock';

// ─── Context contract ─────────────────────────────────────────────────────────

export interface HandoverContextValue {
  handovers: Handover[];
  addHandover: (h: Handover) => void;
}

const HandoverContext = createContext<HandoverContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function HandoverProvider({ children }: { children: ReactNode }) {
  const [handovers, setHandovers] = useState<Handover[]>(MOCK_HANDOVERS);

  function addHandover(h: Handover) {
    setHandovers((prev) => [h, ...prev]);
  }

  return (
    <HandoverContext.Provider value={{ handovers, addHandover }}>
      {children}
    </HandoverContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useHandovers(): HandoverContextValue {
  const ctx = useContext(HandoverContext);
  if (!ctx) {
    throw new Error('useHandovers must be used within a HandoverProvider');
  }
  return ctx;
}
