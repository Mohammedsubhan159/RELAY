import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ActivityEvent } from '../types';
import { prependUniqueActivity } from '../lib/handoverActions';
import { ActivityContext } from './definitions';

interface ActivityProviderProps {
  children: ReactNode;
  initialActivity: ActivityEvent[];
  onPersist?: (activity: ActivityEvent[]) => void;
}

export function ActivityProvider({
  children,
  initialActivity,
  onPersist,
}: ActivityProviderProps) {
  const [activity, setActivity] = useState<ActivityEvent[]>(initialActivity);
  const latestRef = useRef<ActivityEvent[]>(initialActivity);

  function getLatestActivity(): ActivityEvent[] {
    return latestRef.current;
  }

  function recordActivity(event: ActivityEvent) {
    const next = [event, ...latestRef.current];
    latestRef.current = next;
    setActivity(next);
    onPersist?.(next);
  }

  function recordUniqueActivity(event: ActivityEvent) {
    const next = prependUniqueActivity(latestRef.current, event);
    if (next === latestRef.current) return;
    latestRef.current = next;
    setActivity(next);
    onPersist?.(next);
  }

  function replaceActivity(events: ActivityEvent[]) {
    latestRef.current = events;
    setActivity(events);
  }

  return (
    <ActivityContext.Provider
      value={{
        activity,
        getLatestActivity,
        recordActivity,
        recordUniqueActivity,
        replaceActivity,
      }}
    >
      {children}
    </ActivityContext.Provider>
  );
}
