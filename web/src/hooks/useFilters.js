import { useEffect, useState } from "react";
import { fetchStudents } from "@/services/students.js";
import { fetchAllGroups } from "@/services/groups.js";

export function useStudentOptions() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [students, setStudents] = useState([]);
  const [lastPage, setLastPage] = useState(1);

  useEffect(() => {
    fetchStudents({ page, search }).then((res) => {
      setStudents((res.data ?? []).map((item) => ({
        ...item,
        label: item.user?.firstname ? item.user.firstname + " " : "",
      })));
      setLastPage(res.last_page ?? 1);
    }).catch(() => {});
  }, [page, search]);

  return { students, page, setPage, lastPage, setSearch };
}

export function useGroupOptions() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [groups, setGroups] = useState([]);
  const [lastPage, setLastPage] = useState(1);

  useEffect(() => {
    fetchAllGroups({ page, search }).then((res) => {
      setGroups((res.data ?? []).map((item) => ({
        ...item,
        label: (item.module ? item.module + " " : "") + (item.teacher?.user?.firstname ? item.teacher.user.firstname + " " : ""),
      })));
      setLastPage(res.last_page ?? 1);
    }).catch(() => {});
  }, [page, search]);

  return { groups, page, setPage, lastPage, setSearch };
}
