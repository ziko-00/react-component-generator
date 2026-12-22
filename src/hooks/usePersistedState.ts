import { useState, useEffect } from 'react';
import { loadFromStorage, saveToStorage } from '../utils/storage';

/** useState처럼 쓰되 값이 localStorage에 저장되고 새로고침 후 복원된다. */
export function usePersistedState<T>(
  key: string,
  initial: T,
  revive?: (raw: unknown) => T,
) {
  const [state, setState] = useState<T>(() => loadFromStorage(key, initial, revive));

  useEffect(() => {
    saveToStorage(key, state);
  }, [key, state]);

  return [state, setState] as const;
}
