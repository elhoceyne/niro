import { useEffect, useState } from "react";
import { fetchProgram, fetchLevels } from "@/services/levels.js";

export function useDawaratDashboard() {
  const [program, setProgram] = useState([]);
  const [levels, setLevels] = useState([]);

  useEffect(() => {
    fetchProgram().then(setProgram).catch(() => {});
    fetchLevels().then((res) => {
      setLevels((res.data ?? []).map((item) => ({
        ...item,
        label: (item.year ? item.year + " " : "") + (item.education ? item.education + " " : "") + (item.specialty ?? ""),
      })));
    }).catch(() => {});
  }, []);

  return { program, levels };
}
