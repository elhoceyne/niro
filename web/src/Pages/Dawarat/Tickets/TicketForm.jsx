import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import chroma from "chroma-js";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Dialog } from "@/Components/UI/Dialog";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { TicketChair } from "../Amphitheaters/TicketChair";
import { useTicketMutation } from "@/hooks/useTickets.js";
import { fetchStudents } from "@/services/students.js";
import { fetchAllDawarats } from "@/services/dawarat.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { ActionButton, FieldError, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { validateSchema } from "@/utils/validation.js";

function buildTicketSchema(t) {
	const idField = (field) =>
		z
			.union([z.string(), z.number()], { required_error: t("valFieldRequired", { field }) })
			.transform((val) => String(val ?? "").trim())
			.refine((val) => val.length > 0, t("valFieldRequired", { field }));
	const nonNegNum = (field) =>
		z.coerce
			.number({ error: t("valMustBeNumber", { field }) })
			.refine((n) => Number.isFinite(n) && n >= 0, t("valCannotBeNegative", { field }));

	return z.object({
		dawarat_id: idField(t("dawarat")),
		student_id: idField(t("roleStudent")),
		discount: nonNegNum(t("discount")),
	});
}

export function TicketForm({ action, data, hide, getDawarat }) {
	const { t } = useTranslation();
	const ticketSchema = useMemo(() => buildTicketSchema(t), [t]);
	const [row, setRow] = useState(null);
	const [seat, setSeat] = useState(null);
	const [studentForm, setStudentForm] = useState(false);
	const [discount, setDiscount] = useState(0);
	const [dawarat, setDawarat] = useState({});
	const [student_id, setStudentId] = useState("");
	const [groups, setGroups] = useState([]);
	const [students, setStudents] = useState([]);
	const [groupPage, setGroupPage] = useState(1);
	const [studentPage, setStudentPage] = useState(1);
	const [lastStudentPage, setLastStudentPage] = useState(1);
	const [lastGroupPage, setLastGroupPage] = useState(1);
	const [chairs, setChairs] = useState([]);
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const handleSuccess = useCallback(async () => {
		await getDawarat?.();
		hide?.();
	}, [getDawarat, hide]);

	const {
		dispatch,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useTicketMutation(action, data, handleSuccess);

	const clearFieldError = (field) => {
		if (clientErrors[field]) {
			setClientErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (clientBanner) setClientBanner("");
	};

	const loadStudents = useCallback(() => {
		fetchStudents({ page: studentPage })
			.then((res) => {
				setStudents(
					(res.data ?? []).map((item) => ({
						...item,
						label: item.user?.firstname ? `${item.user.firstname} ${item.user.lastname ?? ""}`.trim() : "",
					}))
				);
				setLastStudentPage(res.last_page ?? 1);
			})
			.catch(() => {});
	}, [studentPage]);

	useEffect(() => {
		loadStudents();
	}, [loadStudents]);

	useEffect(() => {
		fetchAllDawarats({ page: groupPage })
			.then((res) => {
				setGroups(
					(res.data ?? []).map((item) => ({
						...item,
						label: `${item.module ? item.module + " " : ""}${item.teacher?.user?.firstname ?? ""}`.trim(),
					}))
				);
				setLastGroupPage(res.last_page ?? 1);
			})
			.catch(() => {});
	}, [groupPage]);

	useEffect(() => {
		if (!dawarat?.amphi) {
			setChairs([]);
			return;
		}
		const nbRows = Number(dawarat.amphi.nb_rows) || 0;
		const nbCols = Number(dawarat.amphi.nb_columns) || 0;
		if (nbRows <= 0 || nbCols <= 0) {
			setChairs([]);
			return;
		}

		const updatedChairs = Array.from({ length: nbRows }, () =>
			Array.from({ length: nbCols }, () => ({ selected: false, selecting: false, color: null }))
		);

		dawarat.amphi?.sections?.forEach((section, idx) => {
			const hue = 120 + ((idx * 47) % 110);
			const color = chroma.hsl(hue, 0.8, 0.45).hex().toUpperCase();
			for (let i = section.starting_row; i <= section.ending_row; i++) {
				for (let j = section.starting_column; j <= section.ending_column; j++) {
					if (i >= 0 && i < nbRows && j >= 0 && j < nbCols && updatedChairs[i]?.[j]) {
						updatedChairs[i][j].color = color;
						updatedChairs[i][j].selected = true;
					}
				}
			}
		});

		if (action === "edit" && data?.row != null && data?.seat != null && updatedChairs[data.row]?.[data.seat]) {
			updatedChairs[data.row][data.seat].selecting = true;
		}

		Object.values(dawarat.tickets ?? {}).forEach((t) => {
			if (t.status === "paid" && updatedChairs[t.row]?.[t.seat]) {
				updatedChairs[t.row][t.seat].selected = false;
				updatedChairs[t.row][t.seat].color = null;
			}
		});

		setChairs(updatedChairs);
	}, [dawarat, action, data?.row, data?.seat]);

	useEffect(() => {
		if (action === "edit" && data) {
			setRow(data.row ?? null);
			setSeat(data.seat ?? null);
			setStudentId(data.student_id ?? "");
			setDawarat(data.dawarat ?? {});
			setDiscount(data.discount ?? 0);
		}
	}, [action, data]);

	const handleClick = (r, c) => {
		if (!chairs[r]?.[c]?.selected) return;
		setChairs((prev) =>
			prev.map((rowArr, rIdx) =>
				rowArr.map((chair, cIdx) => ({
					...chair,
					selecting: rIdx === r && cIdx === c && chair.selected,
				}))
			)
		);
		setRow(r);
		setSeat(c);
	};

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const handleSubmit = async (event) => {
		event.preventDefault();
		const validation = validateSchema(ticketSchema, {
			dawarat_id: dawarat?.id ?? "",
			student_id,
			discount,
		});

		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");
		await dispatch({
			row,
			seat,
			discount: validation.data.discount,
			location: "",
			student_id: validation.data.student_id,
			dawarat_id: validation.data.dawarat_id,
		});
	};

	return (
		<>
			<Dialog
				open={studentForm}
				size="lg"
				closeLabel={t("close")}
				title={t("studentForm")}
				onClose={() => {
					setStudentForm(false);
					loadStudents();
				}}
			>
				<StudentForm
					hide={() => {
						setStudentForm(false);
						loadStudents();
					}}
					action="add"
				/>
			</Dialog>
			<form onSubmit={handleSubmit} noValidate className="w-full space-y-4">
				<FormErrorBanner message={bannerError} />

				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground">
						{t("dawarat")}
					</label>
					<SelectOption
						dataLabel="ticket-dawarat"
						placeholder={t("selectDawarat")}
						value={dawarat}
						onChange={(option) => {
							setDawarat(option || {});
							clearFieldError("dawarat_id");
						}}
						data={groups}
						page={groupPage}
						setPage={setGroupPage}
						withPagination
						lastPage={lastGroupPage}
					/>
					<FieldError error={fieldErrors.dawarat_id} />
				</div>

				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground">
						{t("roleStudent")}
					</label>
					<div className="flex flex-row items-center gap-2">
						<div className="min-w-0 flex-1">
							<SelectOption
								dataLabel="ticket-student"
								placeholder={t("selectStudent")}
								value={student_id}
								onChange={(option) => {
									setStudentId(option?.id || "");
									clearFieldError("student_id");
								}}
								data={students}
								page={studentPage}
								setPage={setStudentPage}
								withPagination
								lastPage={lastStudentPage}
							/>
						</div>
						<ActionButton
							type="button"
							variant="primary"
							size="md"
							onClick={() => setStudentForm(true)}
						>
							<i className="fa-solid fa-plus inline-flex items-center justify-center leading-none" aria-hidden="true" />
							<span>{t("add")}</span>
						</ActionButton>
					</div>
					<FieldError error={fieldErrors.student_id} />
				</div>

				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="ticket-discount">
						{t("discount")}
						{dawarat?.price_per_month ? (
							<span className="ms-1.5 font-normal text-muted">
								({t("price")}: {formatCurrency(dawarat.price_per_month, "DZD")})
							</span>
						) : null}
					</label>
					<input
						id="ticket-discount"
						placeholder={t("discount")}
						className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						value={discount}
						onChange={(e) => {
							setDiscount(e.target.value);
							clearFieldError("discount");
						}}
						type="number"
						min="0"
						onWheel={(e) => e.target.blur()}
					/>
					<FieldError error={fieldErrors.discount} />
				</div>

				{dawarat?.amphi && (
					<div>
						<label className="mb-1.5 block text-xs font-medium text-foreground">
							{t("amphitheater")}
						</label>
						<SafeBoundary variant="section" title={t("seatingPreviewError")}>
							<div className="w-full overflow-auto rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3 text-center">
								<div className="inline-flex flex-col flex-nowrap">
									{chairs?.map((rows, rowIndex) => (
										<div key={rowIndex} className="flex">
											{rows.map((_, colIndex) => (
												<TicketChair
													key={colIndex}
													row={rowIndex}
													col={colIndex}
													onClick={handleClick}
													chairs={chairs}
												/>
											))}
										</div>
									))}
								</div>
							</div>
						</SafeBoundary>
						<FieldError error={fieldErrors.row || fieldErrors.seat} />
					</div>
				)}

				<div className="flex justify-end pt-2">
					<ActionButton
						type="submit"
						dataLabel="ticket-save"
						loading={isPending}
						loadingText={t("saving")}
						className="w-full"
					>
						{t("save")}
					</ActionButton>
				</div>
			</form>
		</>
	);
}
