import { useEffect, useState } from 'react';

export type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

/** `load` must be stable (module level). A result for an older `key` is ignored. */
export function useLoad<T>(key: string, load: (key: string) => Promise<T>): Load<T> {
  const [state, setState] = useState<{ key: string; result: Load<T> }>();
  useEffect(() => {
    let ignore = false;
    load(key).then(
      (data) => {
        if (!ignore) setState({ key, result: { status: 'ready', data } });
      },
      () => {
        if (!ignore) setState({ key, result: { status: 'error' } });
      },
    );
    return () => {
      ignore = true;
    };
  }, [key, load]);
  return state?.key === key ? state.result : { status: 'loading' };
}
