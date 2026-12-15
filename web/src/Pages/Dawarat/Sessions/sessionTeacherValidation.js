export function validateSessionTeacherRows(rows, t) {
	const seen = new Set();
	for (let i = 0; i < rows.length; i += 1) {
		const row = rows[i];
		const tid = String(row?.teacher_id || "").trim();
		if (!tid) {
			return { valid: false, message: t("valFieldRequired", { field: t("roleTeacher") }) };
		}
		if (seen.has(tid)) {
			return { valid: false, message: t("valDuplicateTeacher") };
		}
		seen.add(tid);

		const val = Number(row?.cut_value);
		if (!Number.isFinite(val) || val < 0) {
			return { valid: false, message: t("valCannotBeNegative", { field: t("cutValue") }) };
		}
		if (row?.cut_type === "percentage" && val > 100) {
			return { valid: false, message: t("valPercentageMax100") };
		}
	}
	return {
		valid: true,
		rows: rows.map((row) => ({
			teacher_id: String(row.teacher_id),
			cut_type: row.cut_type === "percentage" ? "percentage" : "fixed",
			cut_value: Number(row.cut_value || 0),
			notes: row.notes ? String(row.notes).trim() : "",
		})),
	};
}
