import { useTranslation } from "react-i18next";
import { MyStudents as ParentStudents } from "@/Management/Users/Parents/MyStudents";
import { MyStudents as TeacherStudents } from "@/Management/Users/Teachers/MyStudents";
import { CardStudents } from "./CardStudents";

// components

export function Students() {
	const { t } = useTranslation();
	const role = localStorage.getItem("role");
	return <>{role === "supervisor" ? <ParentStudents /> : role === "teacher" ? <TeacherStudents /> : <CardStudents data-title={t("allStudents")} />}</>;
}
