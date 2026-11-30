import { useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};

/**
 * React 19 / Next.js compliant hook to safely detect client-side mounting
 * without causing cascading re-renders or violating react-hooks/set-state-in-effect.
 */
export function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}
