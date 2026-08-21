import { useState, useEffect, useCallback, useRef } from 'react';
import fetchWithAuth from '../api/client';

// Client-side in-memory cache for instant UI rendering
const memoryCache = new Map();

export function clearClientCache(pattern) {
  if (!pattern) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.includes(pattern)) {
      memoryCache.delete(key);
    }
  }
}

export function useApi(endpoint, options = {}, dependencies = []) {
  const optionsString = JSON.stringify(options);
  const cacheKey = `${endpoint}_${optionsString}`;
  const isMountedRef = useRef(true);

  // Initialize with cached entry if present
  const initialCache = memoryCache.get(cacheKey);

  const [data, setData] = useState(initialCache ? initialCache.data : null);
  const [loading, setLoading] = useState(!initialCache);
  const [error, setError] = useState(null);

  const fetchData = useCallback(
    async (force = false) => {
      if (!endpoint) return;

      const currentCached = memoryCache.get(cacheKey);
      if (currentCached && !force) {
        setData(currentCached.data);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const opts = JSON.parse(optionsString);
        const result = await fetchWithAuth(endpoint, opts);

        memoryCache.set(cacheKey, { data: result, timestamp: Date.now() });

        if (isMountedRef.current) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (isMountedRef.current) {
          // If we already have cached data, keep displaying it gracefully
          if (!currentCached) {
            setError(err);
            setData(null);
          }
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    },
    [endpoint, optionsString, cacheKey, ...dependencies]
  );

  useEffect(() => {
    isMountedRef.current = true;
    fetchData();
    return () => {
      isMountedRef.current = false;
    };
  }, [fetchData]);

  const refetch = useCallback(() => fetchData(true), [fetchData]);

  return { data, loading, error, refetch };
}

