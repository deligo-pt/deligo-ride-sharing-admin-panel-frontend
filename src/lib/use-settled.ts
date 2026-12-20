"use client";

import { useEffect, useState } from "react";

/** The value once it has stopped changing: one search call per pause, not per key. */
export function useSettled(value: string, ms = 400) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
