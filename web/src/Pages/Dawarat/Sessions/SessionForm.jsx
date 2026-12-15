import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import moment from "moment/moment";
import api, { extractApiErrors } from "@/config/axios.js";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { createDawaratSession } from "@/services/sessions.js";
import { fetchAllDawarats } from "@/services/dawarat.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { ActionButton, FieldError, FormErrorBanner, InlineSpinner } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { validateSchema } from "@/utils/validation.js";
import { validateSessionTeacherRows } from "./sessionTeacherValidation.js";

function buildSessionSchema(t) {
	return z.object({
		group_id: z
			.union([z.string(), z.number()], {
				required_error: t("valFieldRequired", { field: t("dawarat") }),
			})
			.transform((val) => String(val ?? "").trim())
			.refine((val) => val.length > 0, t("valFieldRequired", { field: t("dawarat") })),
		repeating: z.enum(["weekly", "monthly", "once"], {
			message: t("valSelectSessionType"),
		}),
	});
}

function formatSlotWindow(startStr, endStr, locale) {
	const start = moment(startStr);
	const end = moment(endStr);
	const startText = start.isValid()
		? new Intl.DateTimeFormat(locale, {
				weekday: "long",
				hour: "2-digit",
				minute: "2-digit",
				hour12: false,
			}).format(start.toDate())
		: "";
	const endText = end.isValid()
		? new Intl.DateTimeFormat(locale, {
				hour: "2-digit",
				minute: "2-digit",
				hour12: false,
			}).format(end.toDate())
		: "";
	return `${startText} - ${endText}`;
}

export function SessionTeachersEditor({ rows = [], onChange, teachers = [] }) {
	const { t } = useTranslation();

	const handleAddRow = () => {
		const usedIds = new Set(rows.map((r) => String(r.teacher_id)));
		const nextTeacher = teachers.find((item) => !usedIds.has(String(item.id))) || teachers[0];
		onChange([
			...rows,
			{
				teacher_id: nextTeacher?.id ? String(nextTeacher.id) : "",
				cut_type: "fixed",
				cut_value: 0,
				notes: "",
			},
		]);
	};

	const handleUpdateRow = (idx, patch) => {
		onChange(rows.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
	};

	const handleRemoveRow = (idx) => {
		onChange(rows.filter((_, i) => i !== idx));
	};

	return (
		<div className="space-y-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h5 className="text-xs font-semibold text-foreground">{t("sessionTeachers")}</h5>
					<p className="text-[11px] text-muted">{t("oneTimeWorkshopSessionsSub")}</p>
				</div>
				<ActionButton
					type="button"
					variant="secondary"
					size="sm"
					dataLabel="add-session-teacher"
					onClick={handleAddRow}
					disabled={teachers.length === 0}
				>
					<i className="fa-solid fa-plus text-xs" aria-hidden="true" />
					<span>{t("addTeacherRow")}</span>
				</ActionButton>
			</div>

			{rows.length === 0 ? (
				<p className="rounded-xl border border-dashed border-md-outline-variant bg-md-surface-lowest px-3 py-2.5 text-xs text-muted">
					{t("noSessionTeachers")}
				</p>
			) : (
				<div className="space-y-2.5">
					{rows.map((row, idx) => (
						<div
							key={`${row.teacher_id || "new"}-${idx}`}
							className="grid grid-cols-1 gap-2 rounded-2xl border border-md-outline-variant bg-md-surface-lowest p-3 sm:grid-cols-12 sm:items-end"
						>
							<div className="sm:col-span-4">
								<label className="mb-1 block text-[11px] font-medium text-muted">
									{t("roleTeacher")}
								</label>
								<select
									data-label={`session-teacher-select-${idx}`}
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									value={row.teacher_id}
									onChange={(e) => handleUpdateRow(idx, { teacher_id: e.target.value })}
								>
									<option value="">{t("selectTeacher")}</option>
									{teachers.map((teacher) => {
										const fullName =
											[teacher.user?.firstname, teacher.user?.lastname]
												.filter(Boolean)
												.join(" ")
												.trim() || teacher.label || teacher.id;
										return (
											<option key={teacher.id} value={teacher.id}>
												{fullName}
											</option>
										);
									})}
								</select>
							</div>

							<div className="sm:col-span-3">
								<label className="mb-1 block text-[11px] font-medium text-muted">
									{t("cutType")}
								</label>
								<select
									data-label={`session-teacher-cut-type-${idx}`}
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									value={row.cut_type}
									onChange={(e) => handleUpdateRow(idx, { cut_type: e.target.value })}
								>
									<option value="fixed">{t("cutTypeFixed")}</option>
									<option value="percentage">{t("cutTypePercentage")}</option>
								</select>
							</div>

							<div className="sm:col-span-2">
								<label className="mb-1 block text-[11px] font-medium text-muted">
									{t("cutValue")}
								</label>
								<input
									type="number"
									min="0"
									max={row.cut_type === "percentage" ? "100" : undefined}
									onWheel={(e) => e.target.blur()}
									data-label={`session-teacher-cut-value-${idx}`}
									className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									value={row.cut_value}
									onChange={(e) => handleUpdateRow(idx, { cut_value: e.target.value })}
								/>
							</div>

							<div className="sm:col-span-2">
								<label className="mb-1 block text-[11px] font-medium text-muted">
									{t("notes")}
								</label>
								<input
									type="text"
									data-label={`session-teacher-notes-${idx}`}
									placeholder={t("teacherNotesPlaceholder")}
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									value={row.notes ?? ""}
									onChange={(e) => handleUpdateRow(idx, { notes: e.target.value })}
								/>
							</div>

							<div className="flex justify-end sm:col-span-1">
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("remove")}
									title={t("remove")}
									dataLabel={`remove-session-teacher-${idx}`}
									onClick={() => handleRemoveRow(idx)}
								>
									<i className="fa-solid fa-trash" aria-hidden="true" />
								</IconButton>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

export function SessionTeachersDialog({ open, onClose, session, onSaved }) {
	const { t } = useTranslation();
	const [teachers, setTeachers] = useState([]);
	const [rows, setRows] = useState([]);
	const [isLoading, setIsLoading] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState("");
	const savingRef = useRef(false);

	useEffect(() => {
		if (!open || !session?.id) return;
		let cancelled = false;
		setIsLoading(true);
		setError("");

		Promise.all([
			api.get("/dawarat/teachers", { params: { perPage: 100 } }),
			api.get(`/dawarat/sessions/${session.id}/teachers`),
		])
			.then(([teachersRes, sessionTeachersRes]) => {
				if (cancelled) return;
				const list = teachersRes?.data?.data ?? teachersRes?.data ?? [];
				setTeachers(Array.isArray(list) ? list : []);

				const assigned =
					sessionTeachersRes?.data?.teachers ??
					sessionTeachersRes?.data?.data ??
					session.session_teachers ??
					[];
				setRows(
					(Array.isArray(assigned) ? assigned : []).map((item) => ({
						teacher_id: String(item.teacher_id ?? ""),
						cut_type: item.cut_type === "percentage" ? "percentage" : "fixed",
						cut_value: item.cut_value ?? 0,
						notes: item.notes ?? "",
					}))
				);
			})
			.catch((err) => {
				if (!cancelled) {
					setError(extractApiErrors(err).message);
				}
			})
			.finally(() => {
				if (!cancelled) setIsLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [open, session?.id, session?.session_teachers]);

	const handleSave = async () => {
		if (!session?.id || savingRef.current) return;
		const check = validateSessionTeacherRows(rows, t);
		if (!check.valid) {
			setError(check.message);
			return;
		}

		savingRef.current = true;
		setIsSaving(true);
		setError("");
		try {
			await api.put(`/dawarat/sessions/${session.id}/teachers`, {
				teachers: check.rows,
			});
			notifySuccess(t("sessionTeachersSaved"));
			await onSaved?.();
			onClose?.();
		} catch (err) {
			const msg = extractApiErrors(err).message;
			setError(msg);
			notifyError(msg);
		} finally {
			savingRef.current = false;
			setIsSaving(false);
		}
	};

	return (
		<Dialog
			open={open}
			onClose={onClose}
			size="lg"
			closeLabel={t("close")}
			title={t("assignSessionTeachers")}
			dataLabel="session-teachers-dialog"
			footer={
				<>
					<ActionButton
						type="button"
						variant="secondary"
						size="md"
						dataLabel="cancel-session-teachers"
						onClick={onClose}
						disabled={isSaving}
					>
						{t("cancel")}
					</ActionButton>
					<ActionButton
						type="button"
						variant="primary"
						size="md"
						dataLabel="save-session-teachers"
						loading={isSaving}
						loadingText={t("saving")}
						disabled={isLoading}
						onClick={handleSave}
					>
						{t("save")}
					</ActionButton>
				</>
			}
		>
			<div className="space-y-4">
				<FormErrorBanner message={error} />
				{isLoading ? (
					<div className="flex items-center justify-center py-8">
						<InlineSpinner className="h-6 w-6" />
					</div>
				) : (
					<SessionTeachersEditor rows={rows} onChange={setRows} teachers={teachers} />
				)}
			</div>
		</Dialog>
	);
}

export function SessionForm({ selectedInfo, setForm, getSessions, defaultGroup }) {
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const sessionSchema = useMemo(() => buildSessionSchema(t), [t]);
	const [repeating, setRepeating] = useState("once");
	const [group, setGroup] = useState(defaultGroup ?? {});
	const [groups, setGroups] = useState([]);
	const [groupPage, setGroupPage] = useState(1);
	const [lastGroupPage, setLastGroupPage] = useState(1);
	const [groupSearch, setGroupSearch] = useState("");
	const [teachers, setTeachers] = useState([]);
	const [sessionTeachers, setSessionTeachers] = useState([]);
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");
	const [isPending, setIsPending] = useState(false);
	const [serverError, setServerError] = useState("");
	const [serverFieldErrors, setServerFieldErrors] = useState({});
	const submittingRef = useRef(false);

	const clearFieldError = useCallback((field) => {
		setClientErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
		setClientBanner("");
	}, []);

	useEffect(() => {
		let cancelled = false;
		api
			.get("/dawarat/teachers", { params: { perPage: 100 } })
			.then((res) => {
				if (cancelled) return;
				const list = res?.data?.data ?? res?.data ?? [];
				setTeachers(Array.isArray(list) ? list : []);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (defaultGroup) {
			setGroup(defaultGroup);
			return;
		}
		let cancelled = false;
		fetchAllDawarats({ page: groupPage, search: groupSearch })
			.then((res) => {
				if (cancelled) return;
				setGroups(
					(res.data ?? []).map((item) => ({
						...item,
						label: [
							item.teacher?.user?.firstname,
							item.module,
							item.type,
							item.level?.education,
							item.level?.year,
							item.level?.specialty,
						]
							.filter(Boolean)
							.join(" "),
					}))
				);
				setLastGroupPage(res.last_page ?? 1);
			})
			.catch(() => {});

		return () => {
			cancelled = true;
		};
	}, [defaultGroup, groupSearch, groupPage]);

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const handleSubmit = async (event) => {
		event.preventDefault();
		if (submittingRef.current) return;

		const validation = validateSchema(sessionSchema, {
			group_id: group?.id ?? "",
			repeating,
		});

		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		const teacherCheck = validateSessionTeacherRows(sessionTeachers, t);
		if (!teacherCheck.valid) {
			setClientBanner(teacherCheck.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");
		setServerError("");
		setServerFieldErrors({});
		submittingRef.current = true;
		setIsPending(true);

		try {
			const createdSession = await createDawaratSession(validation.data.group_id, {
				starts_at: selectedInfo?.startStr,
				ends_at: selectedInfo?.endStr,
				repeating: validation.data.repeating,
				group_id: validation.data.group_id,
			});

			if (teacherCheck.rows.length > 0 && createdSession?.id) {
				await api.put(`/dawarat/sessions/${createdSession.id}/teachers`, {
					teachers: teacherCheck.rows,
				});
			}

			notifySuccess(t("newSessionAdded"));
			setForm(false);
			await getSessions?.();
		} catch (err) {
			const extracted = extractApiErrors(err);
			setServerError(extracted.message);
			setServerFieldErrors(extracted.fieldErrors);
			notifyError(extracted.message);
		} finally {
			submittingRef.current = false;
			setIsPending(false);
		}
	};

	return (
		<div className="w-full">
			<form onSubmit={handleSubmit} noValidate className="space-y-4">
				<FormErrorBanner message={bannerError} />

				<div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5">
					<span className="font-mono-num text-xs font-medium text-foreground">
						{formatSlotWindow(selectedInfo?.startStr, selectedInfo?.endStr, dateLocale)}
					</span>
					<StatusBadge tone="primary">{t("oneTimeWorkshopEvent")}</StatusBadge>
				</div>

				{!defaultGroup && (
					<div className="w-full">
						<label className="mb-1.5 block text-xs font-medium text-foreground">
							{t("dawarat")}
						</label>
						<SelectOption
							placeholder={t("selectDawarat")}
							value={group}
							onChange={(option) => {
								setGroup(option || {});
								clearFieldError("group_id");
							}}
							data={groups}
							page={groupPage}
							setPage={setGroupPage}
							withPagination={true}
							lastPage={lastGroupPage}
							setSearch={setGroupSearch}
						/>
						<FieldError error={fieldErrors.group_id} />
					</div>
				)}

				<div className="w-full">
					<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-session-repeating">
						{t("repeating")}
					</label>
					<select
						id="dawarat-session-repeating"
						data-label="dawarat-session-repeating"
						className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						onChange={(e) => {
							setRepeating(e.target.value);
							clearFieldError("repeating");
						}}
						value={repeating}
					>
						<option value="once">{t("oneTime")}</option>
						<option value="weekly">{t("weekly")}</option>
						<option value="monthly">{t("monthly")}</option>
					</select>
					<FieldError error={fieldErrors.repeating} />
				</div>

				<SessionTeachersEditor
					rows={sessionTeachers}
					onChange={setSessionTeachers}
					teachers={teachers}
				/>

				<div className="flex justify-end pt-2">
					<ActionButton
						type="submit"
						dataLabel="dawarat-session-submit"
						loading={isPending}
						loadingText={t("adding")}
						className="w-full"
					>
						{t("addSession")}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
