import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import QRCode from "react-qr-code";
import { SafeBoundary } from "@/Components/Resilience";
import { IconButton, SearchInput } from "@/Components/UI/Primitives";
import { Student } from "./Student";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function Parent({ user, getUser }) {
	const { t } = useTranslation();
	const [show, setShow] = useState(true);
	const [search, setSearch] = useState("");

	const students = useMemo(() => {
		const list = user?.supervisor?.students ?? [];
		const term = search.trim().toLowerCase();
		if (!term) return list;
		return list.filter((item) => {
			const fullName = [item?.user?.firstname, item?.user?.lastname]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return fullName.includes(term);
		});
	}, [search, user?.supervisor?.students]);

	return (
		<div className="flex flex-col gap-4">
			<div className="flex w-full flex-wrap items-center justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest px-5 py-4">
				<h3 className="font-display text-sm font-semibold text-foreground">{t("myStudentsTitle")}</h3>
				<div className="flex w-full flex-1 sm:max-w-sm">
					<SearchInput
						placeholder={t("searchStudentsPlaceholder")}
						value={search}
						onChange={setSearch}
					/>
				</div>
				<IconButton
					tone="neutral"
					size="md"
					aria-expanded={show}
					aria-label={show ? t("collapseStudents") : t("expandStudents")}
					title={show ? t("collapseStudents") : t("expandStudents")}
					onClick={() => setShow((prev) => !prev)}
				>
					<i
						className={`fa-solid fa-chevron-up transition-transform duration-200 ${
							show ? "" : "rotate-180"
						}`}
						aria-hidden="true"
					/>
				</IconButton>
			</div>

			{show ? (
				<div className="flex w-full flex-col gap-6">
					{students.length === 0 ? (
						<div className="rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-6 text-center text-sm text-muted">
							{t("noStudentsFound")}
						</div>
					) : (
						students.map((student, idx) => (
							<div key={student.id ?? idx} className="flex flex-col gap-4">
								<div className="flex w-full flex-col-reverse items-start justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 md:flex-row md:items-center">
									<div className="flex flex-col gap-1 text-foreground">
										<h4 className="font-display text-base font-semibold capitalize text-foreground">
											{student.user?.firstname} {student.user?.lastname}
										</h4>
										<p className="text-sm text-muted">
											{[student.user?.email, formatPhones(student.user?.phone_numbers)]
												.filter(Boolean)
												.join(" / ")}
										</p>
									</div>

									{student.user?.id ? (
										<SafeBoundary variant="inline" fallback={null}>
											<div className="aspect-square w-24 shrink-0 rounded-[20px] border border-md-outline-variant bg-white p-2 sm:w-28">
												<QRCode
													value={String(student.user.id)}
													style={{ height: "100%", width: "100%" }}
												/>
											</div>
										</SafeBoundary>
									) : null}
								</div>
								<SafeBoundary>
									<Student student={student} getUser={getUser} />
								</SafeBoundary>
							</div>
						))
					)}
				</div>
			) : null}
		</div>
	);
}
