import { useContext } from 'react';
import {
  ActivityContext,
  HandoverContext,
  MobileNavContext,
  TaskContext,
  WorkspaceContext,
} from './definitions';
import type {
  ActivityContextValue,
  HandoverContextValue,
  MobileNavContextValue,
  TaskContextValue,
  WorkspaceContextValue,
} from './definitions';

export function useActivity(): ActivityContextValue {
  const ctx = useContext(ActivityContext);
  if (!ctx) {
    throw new Error('useActivity must be used within an ActivityProvider');
  }
  return ctx;
}

export function useTasks(): TaskContextValue {
  const ctx = useContext(TaskContext);
  if (!ctx) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return ctx;
}

export function useHandovers(): HandoverContextValue {
  const ctx = useContext(HandoverContext);
  if (!ctx) {
    throw new Error('useHandovers must be used within a HandoverProvider');
  }
  return ctx;
}

export function useMobileNav(): MobileNavContextValue {
  const ctx = useContext(MobileNavContext);
  if (!ctx) {
    throw new Error('useMobileNav must be used within MobileNavProvider');
  }
  return ctx;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within RelayProviders');
  }
  return ctx;
}
