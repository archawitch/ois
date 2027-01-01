"use client";

import { useCallback, useEffect, useState } from "react";

export function useQueryParam<T extends string>(
  key: string,
  defaultValue: T,
  allowed?: readonly T[]
): [T, (next: T) => void] {
  const [value, setValueState] = useState<T>(defaultValue);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get(key);
      if (raw !== null && (!allowed || allowed.includes(raw as T))) {
        setValueState(raw as T);
      } else {
        setValueState(defaultValue);
      }
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, defaultValue]);

  const setValue = useCallback(
    (next: T) => {
      setValueState(next);
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      if (!next || next === defaultValue) {
        url.searchParams.delete(key);
      } else {
        url.searchParams.set(key, next);
      }
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    },
    [key, defaultValue]
  );

  return [value, setValue];
}
