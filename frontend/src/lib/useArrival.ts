"use client";
import { useEffect, useRef } from "react";

/** Calls `fn` once with a query parameter the page was opened with (e.g. ?new from a dashboard quick action), then drops it from the URL. */
export function useArrival(name: string, fn: (value: string) => void) {
  const run = useRef(fn);
  useEffect(() => {
    const value = new URLSearchParams(location.search).get(name);
    if (value === null) return;
    history.replaceState(null, "", location.pathname);
    run.current(value);
  }, [name]);
}
