import { useCallback, useEffect, useRef, useState } from 'react';

import type { BranchwaterResult } from '../utils/branchwater';
import { searchBranchwater } from '../utils/branchwaterSearch';

type SearchStatus =
  | 'idle'
  | 'submitting'
  | 'queued'
  | 'running'
  | 'success'
  | 'empty'
  | 'error';

interface SearchState {
  results: BranchwaterResult[];
  isLoading: boolean;
  error: string | null;
  status: SearchStatus;
}

const initialState: SearchState = {
  results: [],
  isLoading: false,
  error: null,
  status: 'idle',
};

export default function useBranchwaterSearch(): SearchState & {
  search: (url: string, payload?: unknown) => Promise<void>;
  reset: () => void;
} {
  const [state, setState] = useState<SearchState>(initialState);
  const activeRequest = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, []);

  const reset = useCallback(() => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    if (mounted.current) setState(initialState);
  }, []);

  const search = useCallback(async (url: string, payload?: unknown) => {
    activeRequest.current?.abort();
    if (!mounted.current) return;

    const controller = new AbortController();
    activeRequest.current = controller;
    const isCurrent = (): boolean =>
      mounted.current &&
      activeRequest.current === controller &&
      !controller.signal.aborted;

    setState({ ...initialState, isLoading: true, status: 'submitting' });
    try {
      const results = await searchBranchwater(url, payload, {
        signal: controller.signal,
        onStatus: (status) => {
          if (isCurrent()) setState((previous) => ({ ...previous, status }));
        },
      });
      if (isCurrent()) {
        setState({
          results,
          isLoading: false,
          error: null,
          status: results.length > 0 ? 'success' : 'empty',
        });
      }
    } catch (error) {
      if (isCurrent()) {
        setState({
          ...initialState,
          status: 'error',
          error:
            error instanceof Error
              ? error.message
              : 'The Branchwater search failed.',
        });
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }, []);

  return { ...state, search, reset };
}
