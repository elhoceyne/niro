import { useCallback, useEffect, useState } from "react";
import { extractApiErrors } from "@/config/axios.js";
import { fetchStudents } from "@/services/students.js";
import { fetchAllGroups } from "@/services/groups.js";

function usePaginatedOptions(fetcher, formatItem) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    fetcher({ page, search })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res?.data ?? []);
        setItems(list.map(formatItem));
        setLastPage(res?.last_page ?? 1);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, refreshKey]);

  return { items, page, setPage, lastPage, setSearch, isLoading, error, reload };
}

export function useStudentOptions() {
  const { items: students, ...rest } = usePaginatedOptions(fetchStudents, (item) => ({
    ...item,
    label: item.user?.firstname ? `${item.user.firstname} ` : "",
  }));

  return { students, ...rest };
}

export function useGroupOptions() {
  const { items: groups, ...rest } = usePaginatedOptions(fetchAllGroups, (item) => ({
    ...item,
    label:
      (item.module ? `${item.module} ` : "") +
      (item.teacher?.user?.firstname ? `${item.teacher.user.firstname} ` : ""),
  }));

  return { groups, ...rest };
}
