import { useMemo, useState } from "react";
import QRCode from "react-qr-code";
import { SafeBoundary } from "@/Components/Resilience";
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
	const [show, setShow] = useState(false);
	const [search, setSearch] = useState("");

	const students = useMemo(() => {
		const list = user?.supervisor?.students ?? [];
		const term = search.trim().toLowerCase();
		if (!term) return list;
		return list.filter((item) =>
			(item?.user?.firstname ?? "").toLowerCase().includes(term)
		);
	}, [search, user?.supervisor?.students]);

	return (
		<div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-border bg-surface shadow-sm">
			<div className="flex w-full flex-row items-center justify-between gap-4 px-6 py-4">
				<h6 className="font-semibold text-foreground">My Students</h6>
				<div className="flex w-1/2 flex-row gap-4">
					<div className="flex w-full flex-row flex-nowrap items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2 shadow-sm">
						<i className="fa-solid fa-search text-muted" />
						<input
							className="w-full bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
							placeholder="Search students..."
							type="text"
							value={search}
							onChange={(event) => setSearch(event.target.value)}
						/>
					</div>
				</div>
				<button
					type="button"
					aria-expanded={show}
					aria-label={show ? "Collapse students" : "Expand students"}
					onClick={() => setShow((prev) => !prev)}
					className="p-1 text-foreground transition-transform duration-200"
				>
					<i
						className={`fa-solid fa-chevron-up text-xl transition-transform duration-200 ${
							show ? "" : "-scale-y-100"
						}`}
					/>
				</button>
			</div>

			{show ? (
				<div className="flex w-full flex-col gap-4 px-6 pb-6">
					{students.length === 0 ? (
						<p className="text-center text-sm text-muted">No students found.</p>
					) : (
						students.map((student, idx) => (
							<div key={student.id ?? idx} className="flex flex-col gap-4">
								<div className="flex w-full flex-col-reverse justify-between gap-4 rounded-xl border border-border bg-surface-elevated p-4 shadow-sm md:flex-row">
									<div className="flex flex-col gap-1 text-foreground">
										<h4 className="font-mono text-base font-semibold capitalize">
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
											<div className="aspect-square w-full shrink-0 rounded-lg border border-border bg-white p-1.5 md:w-28">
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
