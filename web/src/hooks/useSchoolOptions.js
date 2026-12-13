import { useCallback, useEffect, useRef, useState } from "react";
import { extractApiErrors } from "@/config/axios.js";
import { fetchSchoolOptions } from "@/services/options.js";

const DEFAULT_ONLY = ["levels", "teachers", "groups", "amphitheaters"];

const EMPTY_OPTIONS = {
  levels: [],
  teachers: [],
  groups: [],
  amphitheaters: [],
};

export function useSchoolOptions(only = DEFAULT_ONLY, { enabled = true } = {}) {
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [isLoading, setIsLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const onlyKey = Array.isArray(only)
    ? only.filter(Boolean).join(",")
    : String(only ?? "");

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const requested = onlyKey ? onlyKey.split(",") : DEFAULT_ONLY;
      const data = await fetchSchoolOptions(requested);
      if (reqId !== requestIdRef.current) return null;
      const normalized = {
        levels: data?.levels ?? [],
        teachers: data?.teachers ?? [],
        groups: data?.groups ?? [],
        amphitheaters: data?.amphitheaters ?? [],
      };
      setOptions(normalized);
      return normalized;
    } catch (err) {
      if (reqId !== requestIdRef.current) return null;
      const { message } = extractApiErrors(err);
      setError(message);
      return null;
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [onlyKey]);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [enabled, reload]);

  return {
    levels: options.levels,
    teachers: options.teachers,
    groups: options.groups,
    amphitheaters: options.amphitheaters,
    isLoading,
    error,
    reload,
  };
}
