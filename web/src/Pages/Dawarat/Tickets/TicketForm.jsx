import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Dialog } from "@/Components/UI/Dialog";
import { StatusBadge } from "@/Components/UI/Primitives";
import { SessionPriceStepper } from "@/Components/UI/SessionPriceStepper";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { VenueSeatMap } from "../Amphitheaters/VenueSeatMap";
import { normalizeVenueLayout } from "../Amphitheaters/venueLayoutUtils";
import { useTicketMutation } from "@/hooks/useTickets.js";
import { fetchStudents } from "@/services/students.js";
import { fetchAllDawarats, fetchDawaratSeating } from "@/services/dawarat.js";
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
	const [selectedSeatObj, setSelectedSeatObj] = useState(null);
	const [bookedSeats, setBookedSeats] = useState([]);
	const [amphiDetails, setAmphiDetails] = useState(null);
	const [studentForm, setStudentForm] = useState(false);
	const [discount, setDiscount] = useState(0);
	const [dawarat, setDawarat] = useState({});
	const [student_id, setStudentId] = useState("");
	const [groups, setGroups] = useState([]);
	const [students, setStudents] = useState([]);
	const [groupPage, setGroupPage] = useState(1);
	const [studentPage, setStudentPage] = useState(1);
	const [groupSearch, setGroupSearch] = useState("");
	const [studentSearch, setStudentSearch] = useState("");
	const [lastStudentPage, setLastStudentPage] = useState(1);
	const [lastGroupPage, setLastGroupPage] = useState(1);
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
		fetchStudents({ page: studentPage, search: studentSearch })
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
	}, [studentPage, studentSearch]);

	useEffect(() => {
		loadStudents();
	}, [loadStudents]);

	useEffect(() => {
		fetchAllDawarats({ page: groupPage, search: groupSearch })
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
	}, [groupPage, groupSearch]);

	useEffect(() => {
		if (!dawarat?.id) {
			setAmphiDetails(null);
			setBookedSeats([]);
			return;
		}
		let cancelled = false;
		fetchDawaratSeating(dawarat.id)
			.then((res) => {
				if (cancelled) return;
				setAmphiDetails(res?.amphi ?? dawarat.amphi ?? null);
				const taken = Array.isArray(res?.booked_seats) ? res.booked_seats : [];
				// When editing a ticket, allow keeping its own currently assigned seat
				setBookedSeats(
					action === "edit" && data?.id ? taken.filter((b) => String(b.id) !== String(data.id)) : taken
				);
			})
			.catch(() => {
				if (cancelled) return;
				setAmphiDetails(dawarat.amphi ?? null);
				setBookedSeats(Array.isArray(dawarat.tickets) ? dawarat.tickets : []);
			});
		return () => {
			cancelled = true;
		};
	}, [dawarat?.id, dawarat?.amphi, dawarat?.tickets, action, data?.id]);

	useEffect(() => {
		if (action === "edit" && data) {
			setRow(data.row ?? null);
			setSeat(data.seat ?? null);
			if (data.seat_key || data.seat_label) {
				setSelectedSeatObj({
					seatKey: data.seat_key ?? null,
					seatLabel: data.seat_label ?? null,
					levelName: data.level_name ?? null,
					sectionName: data.section_name ?? null,
					row: data.row ?? null,
					seat: data.seat ?? null,
				});
			}
			setStudentId(data.student_id ?? "");
			const prefill =
				data.dawarat ??
				data.group ??
				(data.dawarat_id || data.group_id ? { id: data.dawarat_id ?? data.group_id } : {});
			setDawarat(
				prefill?.id
					? {
							...prefill,
							label:
								`${prefill.module ? `${prefill.module} ` : ""}${prefill.teacher?.user?.firstname ?? ""}`.trim() ||
								prefill.name ||
								"",
						}
					: {}
			);
			setDiscount(data.discount ?? 0);
		} else if (action === "add" && data?.dawarat?.id) {
			const prefill = data.dawarat;
			setDawarat({
				...prefill,
				label: `${prefill.module ? `${prefill.module} ` : ""}${prefill.teacher?.user?.firstname ?? ""}`.trim() || prefill.name || "",
			});
		}
	}, [action, data]);

	const venueLayout = useMemo(() => {
		const targetAmphi = amphiDetails || dawarat?.amphi;
		if (!targetAmphi) return null;
		return normalizeVenueLayout(targetAmphi);
	}, [amphiDetails, dawarat?.amphi]);

	const ticketSessionPrice = useMemo(() => {
		if (Number(dawarat?.session_price) > 0) {
			return Number(dawarat.session_price);
		}
		const price = Number(dawarat?.price_per_month ?? 0);
		if (price <= 0) return 0;
		return price / Math.max(1, Number(dawarat?.nb_session || 1));
	}, [dawarat?.nb_session, dawarat?.price_per_month, dawarat?.session_price]);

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
			row: selectedSeatObj?.row ?? row,
			seat: selectedSeatObj?.seat ?? seat,
			seat_key: selectedSeatObj?.seatKey ?? null,
			seat_label: selectedSeatObj?.seatLabel ?? null,
			level_name: selectedSeatObj?.levelName ?? null,
			section_name: selectedSeatObj?.sectionName ?? null,
			discount: validation.data.discount,
			location: amphiDetails?.location || dawarat?.amphi?.location || "",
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
							setSelectedSeatObj(null);
							setRow(null);
							setSeat(null);
							clearFieldError("dawarat_id");
						}}
						data={groups}
						page={groupPage}
						setPage={setGroupPage}
						setSearch={(val) => {
							setGroupPage(1);
							setGroupSearch(val);
						}}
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
								setSearch={(val) => {
									setStudentPage(1);
									setStudentSearch(val);
								}}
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
					<label className="mb-1.5 block text-xs font-medium text-foreground">
						{t("discount")}
						{dawarat?.price_per_month ? (
							<span className="ms-1.5 font-normal text-muted">
								({t("price")}: {formatCurrency(dawarat.price_per_month, "DZD")})
							</span>
						) : null}
					</label>
					<SessionPriceStepper
						dataLabel="ticket-discount"
						ariaLabel={t("discount")}
						value={discount}
						min={0}
						max={Number(dawarat?.price_per_month) > 0 ? Number(dawarat.price_per_month) : undefined}
						sessionPrice={ticketSessionPrice}
						showHint={Number(dawarat?.price_per_month ?? 0) > 0}
						onChange={(nextDiscount) => {
							setDiscount(nextDiscount);
							clearFieldError("discount");
						}}
					/>
					<FieldError error={fieldErrors.discount} />
				</div>

				{venueLayout ? (
					<div>
						<div className="mb-1.5 flex items-center justify-between gap-2">
							<label className="block text-xs font-medium text-foreground">
								{t("amphitheater")}
							</label>
							{selectedSeatObj?.seatLabel ? (
								<StatusBadge tone="warning">{selectedSeatObj.seatLabel}</StatusBadge>
							) : null}
						</div>
						<SafeBoundary variant="section" title={t("seatingPreviewError")}>
							<VenueSeatMap
								layout={venueLayout}
								mode="book"
								bookedSeats={bookedSeats}
								selectedSeatKey={selectedSeatObj?.seatKey || null}
								onSelectSeat={(seatObj) => {
									setSelectedSeatObj(seatObj);
									setRow(seatObj.row);
									setSeat(seatObj.seat);
								}}
								onClearSeat={() => {
									setSelectedSeatObj(null);
									setRow(null);
									setSeat(null);
								}}
								pricePerSeat={dawarat?.price_per_month}
							/>
						</SafeBoundary>
						<FieldError error={fieldErrors.row || fieldErrors.seat || fieldErrors.seat_key} />
					</div>
				) : null}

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
