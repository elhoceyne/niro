import { useEffect, useState } from "react";
import { fetchDashboardStats } from "@/services/stats.js";

export function useDashboardStats() {
  const [stats, setStats] = useState({
    financials: "0.00 DA",
    levels: 0,
    users: 0,
    students: 0,
    parents: 0,
    teachers: 0,
    groups: 0,
  });
  const [refresh, setRefresh] = useState(0);

  const reload = () => setRefresh((r) => r + 1);

  useEffect(() => {
    fetchDashboardStats().then((data) => {
      setStats({
        financials: data.financials.balance + ".00 DA",
        levels: data.levels,
        users: data.users,
        students: data.students,
        parents: data.parents,
        teachers: data.teachers,
        groups: data.groups,
      });
    }).catch(() => {});
  }, [refresh]);

  return { stats, reload };
}
