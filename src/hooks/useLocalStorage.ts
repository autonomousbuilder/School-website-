import { useState, useEffect, Dispatch, SetStateAction } from "react";

export function useLocalStorage<T>(key: string, defaultValue: T): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : defaultValue;
  });

  const set = (value: T | ((prev: T) => T)) => {
    const newValue = typeof value === "function" ? (value as (prev: T) => T)(state) : value;
    localStorage.setItem(key, JSON.stringify(newValue));
    setState(newValue);
  };

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(state));
  }, [state, key]);

  return [state, set];
}