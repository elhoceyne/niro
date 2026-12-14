import { useMemo, useState } from "react";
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
		<div className="flex flex-col rounded-xl border border-border bg-surface shadow-2xs">
			<div
				className={`flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 ${
					show ? "border-b border-border" : ""
				}`}
			>
				<h6 className="font-display text-sm font-semibold text-foreground">My Students</h6>
				<div className="flex w-full flex-1 sm:max-w-sm">
					<SearchInput
						placeholder="Search students..."
						value={search}
						onChange={setSearch}
					/>
				</div>
				<IconButton
					tone="neutral"
					size="md"
					aria-expanded={show}
					aria-label={show ? "Collapse students" : "Expand students"}
					title={show ? "Collapse students" : "Expand students"}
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
				<div className="flex w-full flex-col gap-5 p-5">
					{students.length === 0 ? (
						<p className="py-6 text-center text-sm text-muted">No students found.</p>
					) : (
						students.map((student, idx) => (
							<div key={student.id ?? idx} className="flex flex-col gap-4">
								<div className="flex w-full flex-col-reverse items-start justify-between gap-4 rounded-xl border border-border bg-surface-elevated p-4 shadow-2xs md:flex-row md:items-center">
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
											<div className="aspect-square w-24 shrink-0 rounded-lg border border-border bg-white p-1.5 sm:w-28">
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
