import { useCallback, useEffect, useState } from "react";
import { extractApiErrors } from "@/config/axios.js";
import { fetchDashboardStats } from "@/services/stats.js";

const INITIAL_STATS = {
  financials: "0.00 DA",
  levels: 0,
  users: 0,
  students: 0,
  parents: 0,
  teachers: 0,
  groups: 0,
};

export function useDashboardStats() {
  const [stats, setStats] = useState(INITIAL_STATS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refresh, setRefresh] = useState(0);

  const reload = useCallback(() => setRefresh((r) => r + 1), []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    fetchDashboardStats()
      .then((data) => {
        if (!active) return;
        const balance = data?.financials?.balance ?? 0;
        setStats({
          financials: `${balance}.00 DA`,
          levels: data?.levels ?? 0,
          users: data?.users ?? 0,
          students: data?.students ?? 0,
          parents: data?.parents ?? 0,
          teachers: data?.teachers ?? 0,
          groups: data?.groups ?? 0,
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refresh]);

  return { stats, isLoading, error, reload };
}
