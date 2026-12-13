import { useEffect, useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import {
	markDawaratPresence,
	removeDawaratPresence,
	cancelDawaratSession,
} from "@/services/sessions.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { InlineSpinner, SafeBoundary } from "@/Components/Resilience";

export function PresenceSheet({ getPresences, presence, setIds, ids }) {
	const [students, setStudents] = useState(presence.students ?? []);
	const [pendingStudentId, setPendingStudentId] = useState(null);
	const [isCanceling, setIsCanceling] = useState(false);
	const pendingStudentRef = useRef(null);
	const cancelingRef = useRef(false);
	const ComponentRef = useRef();

	useEffect(() => {
		setStudents(presence.students ?? []);
	}, [presence.students]);

	const handleCancel = (id) => {
		setIds(ids.filter((item) => item !== id));
	};

	const handleMarkPresence = async (presenceId, studentId) => {
		if (pendingStudentRef.current !== null || cancelingRef.current) return;
		pendingStudentRef.current = studentId;
		setPendingStudentId(studentId);
		try {
			const res = await markDawaratPresence(presenceId, studentId);
			if (res?.message) {
				notifyError(res.message);
			} else {
				notifySuccess("Action Completed successfully");
			}
			await getPresences?.();
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			pendingStudentRef.current = null;
			setPendingStudentId(null);
		}
	};

	const handleRemovePresence = async (presenceId, studentId) => {
		if (pendingStudentRef.current !== null || cancelingRef.current) return;
		pendingStudentRef.current = studentId;
		setPendingStudentId(studentId);
		try {
			await removeDawaratPresence(presenceId, studentId);
			notifySuccess("Action Completed successfully");
			await getPresences?.();
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			pendingStudentRef.current = null;
			setPendingStudentId(null);
		}
	};

	const handleCancelSession = async (p) => {
		if (cancelingRef.current) return;
		const confirmed = await confirmAction({
			title: "Cancel session?",
			text: "Do you really want to cancel this Dawarat session? This action cannot be undone!",
			confirmText: "Yes, cancel session",
		});
		if (!confirmed) return;

		cancelingRef.current = true;
		setIsCanceling(true);
		try {
			await cancelDawaratSession(p.id);
			notifySuccess("Action Completed successfully");
			handleCancel(p.id);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			cancelingRef.current = false;
			setIsCanceling(false);
		}
	};

	const filter = (input) => {
		setStudents(
			(presence.students ?? []).filter((s) =>
				s.user?.firstname?.toLowerCase().includes(input.toLowerCase())
			)
		);
	};

	const renderTable = (interactive = true) => (
		<table className="w-full border-collapse border">
			<thead className="sticky top-0">
				<tr>
					<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Student</th>
					<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Presence</th>
				</tr>
			</thead>
			<tbody>
				{students.map((student) => {
					const isPresent = student.pivot?.status === "present";
					const isRowPending = pendingStudentId === student.id;
					return (
						<tr key={student.id} className="bg-canvas bg-surface">
							<th className="whitespace-nowrap border-accent text-left align-middle">
								<span className="font-bold">{student.user?.firstname}</span>
							</th>
							<td className="border-accent align-middle h-full">
								<div className="flex items-center gap-2">
									<input
										type="checkbox"
										checked={isPresent}
										readOnly={!interactive}
										disabled={interactive && (pendingStudentId !== null || isCanceling)}
										className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary focus:ring-2 disabled:opacity-50"
										onChange={
											interactive
												? (e) => {
														if (e.target.checked) handleMarkPresence(presence.id, student.id);
														else handleRemovePresence(presence.id, student.id);
													}
												: undefined
										}
									/>
									{interactive && isRowPending && <InlineSpinner className="h-3.5 w-3.5 text-primary" />}
								</div>
							</td>
						</tr>
					);
				})}
			</tbody>
		</table>
	);

	return (
		<SafeBoundary variant="section" title="Presence sheet error">
			<div className="p-2 flex flex-col gap-2 my-2 w-full bg-canvas shadow-lg rounded-lg overflow-x-auto">
				<div className="flex flex-col justify-between w-full">
					<div className="w-full flex flex-row justify-between">
						<div>
							<h6 className="p-0 m-0 uppercase font-semibold text-left text-foreground">
								{presence.group?.module} {presence.group?.type}
							</h6>
							<p className="uppercase font-semibold text-left text-foreground">
								{presence.group?.teacher?.user?.firstname}
							</p>
						</div>
						<div className="flex items-start gap-2">
							<button
								type="button"
								disabled={isCanceling || pendingStudentId !== null}
								onClick={() => handleCancelSession(presence)}
								className="text-danger-hover bg-canvas rounded-lg shadow bg-surface w-8 h-8 flex items-center justify-center ease-linear transition-all duration-150 disabled:opacity-50"
							>
								{isCanceling ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-close" />}
							</button>
							<button
								type="button"
								disabled={isCanceling}
								onClick={() => handleCancel(presence.id)}
								className="text-success-hover bg-canvas rounded-lg shadow bg-surface w-8 h-8 flex items-center justify-center ease-linear transition-all duration-150 disabled:opacity-50"
							>
								<i className="fa-solid fa-check" />
							</button>
						</div>
					</div>
					<div className="flex flex-row w-full justify-between font-bold mt-4">
						<span>
							{moment(presence.starts_at).format("dddd HH:mm")}
							{" - "}
							{moment(presence.ends_at).format("HH:mm")}
						</span>
						<span>
							{presence.present_count} / {presence.students?.length ?? 0}
						</span>
					</div>
				</div>
				<div className="flex flex-row gap-2 w-full">
					<input
						type="text"
						className="flex-1 p-2 placeholder-accent text-foreground bg-canvas rounded-lg focus:outline-none focus:ring ease-linear transition-all duration-150"
						placeholder="Search"
						onChange={(e) => filter(e.target.value)}
					/>
					<ReactToPrint
						trigger={() => (
							<button
								type="button"
								className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface w-fit ease-linear transition-all duration-150"
							>
								<i className="fa-solid fa-print" />
							</button>
						)}
						onAfterPrint={() => {
							notifySuccess("Printing completed successfully");
						}}
						content={() => ComponentRef}
					/>
				</div>
				<div className="hidden">
					<div ref={ComponentRef}>{renderTable(false)}</div>
				</div>
				<div className="max-h-36 overflow-auto">{renderTable(true)}</div>
			</div>
		</SafeBoundary>
	);
}
