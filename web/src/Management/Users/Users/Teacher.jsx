import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { useTranslation } from "react-i18next";
import {
	Banknote,
	CheckCircle2,
	Download,
	FileSpreadsheet,
	RotateCcw,
	Wallet,
} from "lucide-react";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import {
	IconButton,
	KpiCard,
	SegmentedTabs,
	StatusBadge,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { useTeacherDetail } from "@/hooks/useUsers.js";
import {
	exportPayoutsCsv,
	fetchPayouts,
	previewPayouts,
	settlePayout,
	voidPayout,
} from "@/services/payouts.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import {
	formatCurrency,
	translateApiMessage,
	translateMonth,
	translateStatus,
} from "@/utils/i18nDynamic.js";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

function getPresenceTone(status) {
	if (status === "present") return "success";
	if (status === "absent") return "danger";
	return "neutral";
}

function csvCell(value) {
	if (value === null || value === undefined) return '""';
	return `"${String(value).replace(/"/g, '""')}"`;
}

export function Teacher({ user }) {
	const [selectedGroupId, setSelectedGroupId] = useState(null);
	const [month, setMonth] = useState(moment().month());
	const [payoutScope, setPayoutScope] = useState("all");
	const [payoutPreview, setPayoutPreview] = useState(null);
	const [payoutHistory, setPayoutHistory] = useState([]);
	const [payoutsLoading, setPayoutsLoading] = useState(false);
	const [payoutsError, setPayoutsError] = useState("");
	const [selectedSourceIds, setSelectedSourceIds] = useState({});
	const [settleDialogOpen, setSettleDialogOpen] = useState(false);
	const [paymentMethod, setPaymentMethod] = useState("cash");
	const [payoutNotes, setPayoutNotes] = useState("");
	const [settling, setSettling] = useState(false);
	const [settleError, setSettleError] = useState("");
	const [exportingCsv, setExportingCsv] = useState(false);
	const [voidingId, setVoidingId] = useState(null);

	const payoutReqRef = useRef(0);
	const settlingRef = useRef(false);

	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const navigate = useNavigate();

	const teacherId = user?.teacher?.id;
	const currentRole = typeof window !== "undefined" ? localStorage.getItem("role") : "";
	const canManagePayouts =
		currentRole !== "teacher" &&
		currentRole !== "student" &&
		currentRole !== "parent" &&
		currentRole !== "supervisor";

	const { teacher, isLoading, error, reload } = useTeacherDetail(teacherId, month);

	const selected_group = useMemo(
		() => (teacher?.groups ?? []).find((g) => String(g.id) === String(selectedGroupId)) ?? null,
		[teacher?.groups, selectedGroupId]
	);

	const loadPayoutLedger = useCallback(async () => {
		if (!teacherId) return;
		const reqId = ++payoutReqRef.current;
		setPayoutsLoading(true);
		setPayoutsError("");
		const params = {
			category: "group_teacher",
			teacher_id: teacherId,
			...(payoutScope === "month" ? { month: month + 1 } : {}),
		};
		try {
			const [previewRes, historyRes] = await Promise.all([
				previewPayouts(params),
				fetchPayouts(params),
			]);
			if (reqId !== payoutReqRef.current) return;
			const summary = previewRes?.data?.[0] ?? null;
			setPayoutPreview(summary);
			const nextSelection = {};
			for (const item of summary?.unpaid_items ?? []) {
				nextSelection[item.source_id] = true;
			}
			setSelectedSourceIds(nextSelection);
			setPayoutHistory(Array.isArray(historyRes?.data) ? historyRes.data : []);
		} catch (err) {
			if (reqId !== payoutReqRef.current) return;
			const { message } = extractApiErrors(err);
			setPayoutsError(message);
		} finally {
			if (reqId === payoutReqRef.current) {
				setPayoutsLoading(false);
			}
		}
	}, [teacherId, payoutScope, month]);

	useEffect(() => {
		loadPayoutLedger();
		return () => {
			payoutReqRef.current += 1;
		};
	}, [loadPayoutLedger]);

	const summaryData = useMemo(() => {
		const fallbackName = [user?.firstname, user?.lastname].filter(Boolean).join(" ") || t("roleTeacher");
		if (payoutPreview) return payoutPreview;
		if (payoutScope === "month" && teacher?.payout_summary) return teacher.payout_summary;
		if (payoutScope === "all" && teacher?.overall_payout_summary) return teacher.overall_payout_summary;
		return {
			recipient_key: teacherId ? `teacher:${teacherId}` : "",
			recipient_type: "teacher",
			recipient_teacher_id: teacherId || null,
			recipient_name: fallbackName,
			department_id: user?.department_id ?? null,
			gross_collected: 0,
			earned_total: 0,
			already_paid: 0,
			unpaid_balance: 0,
			unpaid_items: [],
		};
	}, [payoutPreview, payoutScope, teacher, teacherId, user, t]);

	const unpaidItems = useMemo(() => summaryData?.unpaid_items ?? [], [summaryData]);

	const selectedItems = useMemo(
		() => unpaidItems.filter((item) => Boolean(selectedSourceIds[item.source_id])),
		[unpaidItems, selectedSourceIds],
	);

	const selectedGrossTotal = useMemo(
		() => selectedItems.reduce((acc, item) => acc + Number(item.gross_amount ?? 0), 0),
		[selectedItems],
	);

	const selectedPayoutTotal = useMemo(
		() => selectedItems.reduce((acc, item) => acc + Number(item.payout_amount ?? 0), 0),
		[selectedItems],
	);

	const allSelected = unpaidItems.length > 0 && selectedItems.length === unpaidItems.length;

	const toggleSelectAll = () => {
		if (allSelected) {
			setSelectedSourceIds({});
		} else {
			const next = {};
			for (const item of unpaidItems) {
				next[item.source_id] = true;
			}
			setSelectedSourceIds(next);
		}
	};

	const handleSettleSubmit = async (event) => {
		event.preventDefault();
		if (settlingRef.current || selectedItems.length === 0) return;

		settlingRef.current = true;
		setSettling(true);
		setSettleError("");

		const uniqueMonths = Array.from(
			new Set(selectedItems.map((item) => Number(item.month)).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12)),
		);
		const resolvedMonth =
			payoutScope === "month"
				? month + 1
				: uniqueMonths.length === 1
					? uniqueMonths[0]
					: null;

		try {
			const response = await settlePayout({
				category: "group_teacher",
				recipient_key: summaryData.recipient_key || `teacher:${teacherId}`,
				recipient_type: "teacher",
				recipient_teacher_id: teacherId,
				recipient_name:
					summaryData.recipient_name ||
					[user?.firstname, user?.lastname].filter(Boolean).join(" ") ||
					t("roleTeacher"),
				department_id: summaryData.department_id ?? user?.department_id ?? null,
				period_month: resolvedMonth,
				period_year: moment().year(),
				payment_method: paymentMethod,
				notes: payoutNotes.trim() || null,
				items: selectedItems.map((item) => ({
					source_type: item.source_type,
					source_id: item.source_id,
					recipient_key: item.recipient_key || summaryData.recipient_key || `teacher:${teacherId}`,
					gross_amount: Number(item.gross_amount ?? 0),
					payout_amount: Number(item.payout_amount ?? 0),
					meta: {
						group_name: item.group_name,
						student_name: item.student_name,
						month: item.month,
						cut_type: item.cut_type,
					},
				})),
			});

			const refCode = response?.payout?.reference_code || "";
			notifySuccess(
				t("payoutSettledSuccess", {
					defaultValue: "Payout settled successfully ({{reference}}).",
					reference: refCode,
				}),
			);
			setSettleDialogOpen(false);
			setPayoutNotes("");
			await Promise.all([loadPayoutLedger(), reload()]);
		} catch (err) {
			const { message } = extractApiErrors(err);
			setSettleError(message);
			notifyError(message);
			if (err?.response?.status === 409) {
				await loadPayoutLedger();
			}
		} finally {
			settlingRef.current = false;
			setSettling(false);
		}
	};

	const handleVoidPayout = async (payout) => {
		if (!payout?.id || voidingId !== null) return;
		const confirmed = await confirmAction({
			title: t("payoutVoidConfirmTitle", { defaultValue: "Void this payout?" }),
			text: t("payoutVoidConfirmText", {
				defaultValue: "This records a reversal in the ledger and unlocks the settled items for future payout.",
			}),
			confirmText: t("payoutVoidConfirmBtn", { defaultValue: "Yes, void payout" }),
			cancelText: t("cancel"),
		});
		if (!confirmed) return;

		setVoidingId(payout.id);
		try {
			await voidPayout(payout.id);
			notifySuccess(
				t("payoutVoidedSuccess", { defaultValue: "Payout voided successfully." }),
			);
			await Promise.all([loadPayoutLedger(), reload()]);
		} catch (err) {
			const { message } = extractApiErrors(err);
			notifyError(message);
		} finally {
			setVoidingId(null);
		}
	};

	const handleExportLedgerCsv = async () => {
		if (!teacherId || exportingCsv) return;
		setExportingCsv(true);
		try {
			const params = {
				category: "group_teacher",
				teacher_id: teacherId,
				...(payoutScope === "month" ? { month: month + 1 } : {}),
			};
			await exportPayoutsCsv(
				params,
				`teacher-payouts-${teacherId}-${payoutScope === "month" ? `m${month + 1}` : "all"}.csv`,
			);
		} catch (err) {
			const { message } = extractApiErrors(err);
			notifyError(message);
		} finally {
			setExportingCsv(false);
		}
	};

	const generateCSV = () => {
		const groups = teacher?.groups ?? [];
		const lines = [];
		lines.push(`${csvCell(t("teacher_data"))}: ${csvCell(teacher?.user?.firstname ?? "")}`);
		lines.push(`${csvCell(t("salary_statement_teacher_month"))}: ${csvCell(parseInt(month, 10) + 1)}`);
		lines.push("");

		groups.forEach((group, index) => {
			const presences = group?.presences ?? [];
			const students = group?.students ?? [];
			const isFixed = group?.teacher_cut_type === "fixed";
			const fixedCut = Number(group?.teacher_fixed_cut ?? 0);
			const fixedScope = group?.teacher_fixed_scope || "per_month";

			lines.push("");
			lines.push(`${csvCell(`${t("number")}: ${index + 1}`)},,${csvCell(`${t("subject")}: ${group?.module || teacher?.modules || ""}`)}`);
			lines.push(`,,${csvCell(`${t("level")}: ${teacher?.levels ?? ""}`)}`);
			lines.push(`,,${csvCell(`${t("salary")}: ${group?.price_per_month ?? 0}`)}`);
			lines.push(
				`,,${csvCell(`${t("colTeacherCut", { defaultValue: "Teacher Cut" })}: ${isFixed ? `${fixedCut} DZD (${fixedScope})` : `${group?.percentage ?? 0}%`}`)}`,
			);
			lines.push(`,,${csvCell(`${t("print_time")}: ${moment().format("HH:mm DD-MM-YYYY")}`)}`);
			lines.push("");

			const headerCells = [csvCell(t("number")), csvCell(t("student_name"))];
			presences.forEach((_, idx) => headerCells.push(csvCell(idx + 1)));
			headerCells.push(
				csvCell(t("amount")),
				csvCell(t("paid_price")),
				csvCell(t("discount")),
				csvCell(t("teacher_amount")),
				csvCell(t("school")),
				csvCell(t("notes")),
			);
			lines.push(headerCells.join(","));

			const dateCells = ["", ""];
			presences.forEach((session) => {
				dateCells.push(csvCell(moment(session.starts_at).format("DD-MM-YYYY HH:mm")));
			});
			lines.push(dateCells.join(","));

			let totalPrice = 0;
			let totalPaid = 0;
			let totalDiscount = 0;
			let totalTeacherShare = 0;
			let totalSchoolShare = 0;

			students.forEach((student, idx) => {
				const rowCells = [csvCell(idx + 1), csvCell(student?.user?.firstname ?? "")];
				presences.forEach((session) => {
					const presenceStatus =
						session.students?.find((s) => s.user_id === student.user_id)?.pivot?.status || "";
					rowCells.push(csvCell(presenceStatus));
				});

				const checkout =
					student.checkouts?.find((c) => c.group_id === group.id) ?? student.checkouts?.[0];
				const price = Number(checkout?.price ?? 0);
				const paidPrice = Number(checkout?.paid_price ?? 0);
				const discount = Number(checkout?.discount ?? 0);
				const netPaid = paidPrice > 0 ? paidPrice : Math.max(0, price - discount);
				const teacherPct = Number(checkout?.teacher_percentage ?? group?.percentage ?? 0);

				totalPrice += price;
				totalPaid += paidPrice;
				totalDiscount += discount;

				if (isFixed) {
					rowCells.push(
						csvCell(price),
						csvCell(paidPrice),
						csvCell(discount),
						csvCell("—"),
						csvCell("—"),
						csvCell(checkout?.notes || t("notAvailable")),
					);
				} else {
					const tShare = (netPaid * teacherPct) / 100;
					const sShare = (netPaid * (100 - teacherPct)) / 100;
					totalTeacherShare += tShare;
					totalSchoolShare += sShare;
					rowCells.push(
						csvCell(price),
						csvCell(paidPrice),
						csvCell(discount),
						csvCell(tShare.toFixed(2)),
						csvCell(sShare.toFixed(2)),
						csvCell(checkout?.notes || t("notAvailable")),
					);
				}
				lines.push(rowCells.join(","));
			});

			if (isFixed) {
				const computedEarned =
					group?.salary_summary?.earned_share !== undefined
						? Number(group.salary_summary.earned_share)
						: fixedScope === "per_session"
							? fixedCut * Math.max(1, presences.length)
							: fixedCut;
				totalTeacherShare = totalPaid > 0 || presences.length > 0 ? computedEarned : 0;
				totalSchoolShare = Math.max(0, totalPaid - totalTeacherShare);
			}

			const countCells = [csvCell(t("total_students_count")), ""];
			presences.forEach((session) => {
				countCells.push(
					csvCell((session.students ?? []).filter((s) => s.pivot?.status === "present").length),
				);
			});
			lines.push(countCells.join(","));

			const totalCells = [csvCell(t("total")), ""];
			presences.forEach(() => totalCells.push(""));
			totalCells.push(
				csvCell(totalPrice.toFixed(2)),
				csvCell(totalPaid.toFixed(2)),
				csvCell(totalDiscount.toFixed(2)),
				csvCell(totalTeacherShare.toFixed(2)),
				csvCell(totalSchoolShare.toFixed(2)),
			);
			lines.push(totalCells.join(","));

			const debt = students.reduce((acc, s) => {
				const c = s.checkouts?.find((co) => co.group_id === group.id) ?? s.checkouts?.[0];
				return acc + ((Number(c?.price ?? 0)) - Number(c?.discount ?? 0) - Number(c?.paid_price ?? 0));
			}, 0);
			const debtCells = [csvCell(t("debt")), ""];
			presences.forEach(() => debtCells.push(""));
			debtCells.push("", "", "", csvCell(debt.toFixed(2)));
			lines.push(debtCells.join(","));
		});

		const csvContent = "\uFEFF" + lines.join("\r\n");
		const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
		const url = window.URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.setAttribute("href", url);
		link.setAttribute("download", `monthly_report_m${parseInt(month, 10) + 1}.csv`);
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		window.URL.revokeObjectURL(url);
	};

	const renderCutBadge = (group) => {
		if (group?.teacher_cut_type === "fixed") {
			const scopeLabel =
				group?.teacher_fixed_scope === "per_session"
					? t("groupFixedScopePerSession", { defaultValue: "Per Session" })
					: t("groupFixedScopePerMonth", { defaultValue: "Per Month" });
			return (
				<StatusBadge tone="primary" className="font-mono-num">
					{t("groupCutBadgeFixed", {
						defaultValue: "Fixed {{amount}} ({{scope}})",
						amount: formatCurrency(group?.teacher_fixed_cut ?? 0, "DZD"),
						scope: scopeLabel,
					})}
				</StatusBadge>
			);
		}
		return (
			<StatusBadge tone="neutral" className="font-mono-num">
				{t("cutBadgePercentageShort", {
					defaultValue: "{{percentage}}%",
					percentage: group?.percentage ?? 0,
				})}
			</StatusBadge>
		);
	};

	const formatPaymentMethod = (method) => {
		const key = String(method || "cash").toLowerCase();
		return t(`paymentMethod_${key}`, { defaultValue: key });
	};

	const groupColumns = [
		{
			key: "module",
			header: t("moduleLabel"),
			cellClassName: "font-semibold",
			render: (group) => [group.module, group.name].filter(Boolean).join(" ") || "—",
		},
		{
			key: "type",
			header: t("typeLabel"),
			render: (group) => group.type?.name ?? group.type ?? "—",
		},
		{
			key: "level",
			header: t("level"),
			cellClassName: "text-muted",
			render: (group) =>
				[group.level?.year, group.level?.education, group.level?.specialty]
					.filter(Boolean)
					.join(" ") || "—",
		},
		{
			key: "cut",
			header: t("payoutTeacherCutCol", { defaultValue: "Teacher Cut" }),
			render: (group) => renderCutBadge(group),
		},
		{
			key: "earned",
			header: t("payoutEarnedCol", { defaultValue: "Earned" }),
			mono: true,
			render: (group) =>
				group?.salary_summary
					? formatCurrency(group.salary_summary.earned_share ?? 0, "DZD")
					: "—",
		},
		{
			key: "capacity",
			header: t("capacity"),
			mono: true,
			render: (group) => `${group.students?.length ?? 0} / ${group.capacity ?? 0}`,
		},
	];

	const studentColumns = [
		{
			key: "name",
			header: t("colName"),
			cellClassName: "font-semibold",
			render: (student) => student.user?.firstname || "—",
		},
		{
			key: "phone",
			header: t("contactPhoneNumber"),
			cellClassName: "text-muted",
			mono: true,
			render: (student) => formatPhones(student.user?.phone_numbers) || "—",
		},
		...(selected_group?.id
			? (selected_group.presences ?? []).map((session, index) => ({
					key: `presence-${session.id ?? index}`,
					header: `${translateMonth(session.month ?? 1)} / ${session.session_number}`,
					align: "center",
					render: (student) => {
						const presenceStatus =
							session.students?.find((s) => s.user_id === student.user_id)?.pivot?.status || "";
						return presenceStatus ? (
							<StatusBadge tone={getPresenceTone(presenceStatus)} className="capitalize">
								{translateStatus(presenceStatus)}
							</StatusBadge>
						) : (
							<span className="text-muted">—</span>
						);
					},
				}))
			: []),
	];

	const unpaidColumns = [
		...(canManagePayouts
			? [
					{
						key: "select",
						header: (
							<input
								type="checkbox"
								checked={allSelected}
								onChange={toggleSelectAll}
								aria-label={t("payoutSelectAllItems", { defaultValue: "Select all" })}
								data-label="payout-select-all"
								className="h-4 w-4 rounded border-md-outline-variant bg-md-surface-lowest text-primary accent-primary"
							/>
						),
						align: "center",
						render: (item) => (
							<input
								type="checkbox"
								checked={Boolean(selectedSourceIds[item.source_id])}
								onChange={(e) => {
									setSelectedSourceIds((prev) => ({
										...prev,
										[item.source_id]: e.target.checked,
									}));
								}}
								aria-label={item.group_name || item.source_id}
								className="h-4 w-4 rounded border-md-outline-variant bg-md-surface-lowest text-primary accent-primary"
							/>
						),
					},
				]
			: []),
		{
			key: "group",
			header: t("payoutColGroup", { defaultValue: "Group" }),
			cellClassName: "font-semibold",
			render: (item) => item.group_name || "—",
		},
		{
			key: "student",
			header: t("payoutColStudentOrScope", { defaultValue: "Student / Scope" }),
			cellClassName: "text-muted",
			render: (item) => item.student_name || "—",
		},
		{
			key: "month",
			header: t("payoutColMonth", { defaultValue: "Month" }),
			render: (item) => (item.month ? translateMonth(item.month) : "—"),
		},
		{
			key: "cut_type",
			header: t("payoutColCutType", { defaultValue: "Cut Type" }),
			render: (item) => (
				<StatusBadge tone={item.cut_type === "fixed" ? "primary" : "neutral"}>
					{item.cut_type === "fixed"
						? t("groupCutTypeFixed", { defaultValue: "Fixed Amount" })
						: t("groupCutTypePercentage", { defaultValue: "Percentage (%)" })}
				</StatusBadge>
			),
		},
		{
			key: "gross",
			header: t("payoutColGross", { defaultValue: "Gross" }),
			mono: true,
			align: "end",
			render: (item) => formatCurrency(item.gross_amount ?? 0, "DZD"),
		},
		{
			key: "share",
			header: t("payoutColShare", { defaultValue: "Teacher Share" }),
			mono: true,
			align: "end",
			cellClassName: "font-semibold",
			render: (item) => formatCurrency(item.payout_amount ?? 0, "DZD"),
		},
	];

	const historyColumns = [
		{
			key: "reference_code",
			header: t("payoutColReference", { defaultValue: "Reference" }),
			mono: true,
			cellClassName: "font-semibold",
			render: (payout) => (
				<StatusBadge tone="neutral" className="font-mono-num">
					{payout.reference_code}
				</StatusBadge>
			),
		},
		{
			key: "paid_at",
			header: t("payoutColPaidAt", { defaultValue: "Paid At" }),
			render: (payout) =>
				payout.paid_at && moment(payout.paid_at).isValid()
					? moment(payout.paid_at).toDate().toLocaleString(dateLocale, {
							day: "2-digit",
							month: "short",
							year: "numeric",
							hour: "2-digit",
							minute: "2-digit",
						})
					: "—",
		},
		{
			key: "period",
			header: t("payoutColMonth", { defaultValue: "Month" }),
			render: (payout) =>
				payout.period_month
					? `${translateMonth(payout.period_month)}${payout.period_year ? ` ${payout.period_year}` : ""}`
					: t("payoutScopeAllMonths", { defaultValue: "All Months" }),
		},
		{
			key: "payment_method",
			header: t("payoutColMethod", { defaultValue: "Method" }),
			render: (payout) => (
				<StatusBadge tone={payout.payment_method === "wallet" ? "info" : "neutral"}>
					{formatPaymentMethod(payout.payment_method)}
				</StatusBadge>
			),
		},
		{
			key: "gross_amount",
			header: t("payoutColGross", { defaultValue: "Gross" }),
			mono: true,
			align: "end",
			render: (payout) => formatCurrency(payout.gross_amount ?? 0, "DZD"),
		},
		{
			key: "payout_amount",
			header: t("payoutColShare", { defaultValue: "Teacher Share" }),
			mono: true,
			align: "end",
			cellClassName: "font-semibold",
			render: (payout) => formatCurrency(payout.payout_amount ?? 0, "DZD"),
		},
		{
			key: "items",
			header: t("payoutColItemsCount", { defaultValue: "Items" }),
			mono: true,
			align: "center",
			render: (payout) => payout.items?.length ?? 0,
		},
		{
			key: "paid_by",
			header: t("payoutColPaidBy", { defaultValue: "Paid By" }),
			cellClassName: "text-muted",
			render: (payout) =>
				[payout.paid_by?.firstname, payout.paid_by?.lastname].filter(Boolean).join(" ") || "—",
		},
		{
			key: "status",
			header: t("colStatus"),
			render: (payout) => (
				<StatusBadge tone={payout.status === "voided" ? "danger" : "success"}>
					{payout.status === "voided"
						? t("payoutStatusVoided", { defaultValue: "Voided" })
						: translateStatus(payout.status || "paid")}
				</StatusBadge>
			),
		},
		...(canManagePayouts
			? [
					{
						key: "actions",
						header: t("commonActions"),
						type: "actions",
						align: "end",
						render: (payout) =>
							payout.status === "paid" ? (
								<IconButton
									tone="danger"
									size="sm"
									loading={voidingId === payout.id}
									disabled={voidingId !== null}
									onClick={() => handleVoidPayout(payout)}
									aria-label={t("payoutVoidAction", { defaultValue: "Void payout" })}
									dataLabel={`void-payout-${payout.reference_code}`}
								>
									<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							) : null,
					},
				]
			: []),
	];

	return (
		<SafeBoundary>
			<Dialog
				open={settleDialogOpen}
				onClose={() => !settling && setSettleDialogOpen(false)}
				title={t("payoutSettleDialogTitle", { defaultValue: "Settle Teacher Payout" })}
				subtitle={t("payoutSettleDialogSubtitle", {
					defaultValue: "Confirm items and payment method. Settled items are locked to prevent double payment.",
				})}
				closeLabel={t("close")}
				size="md"
				dataLabel="settle-payout-dialog"
			>
				<form onSubmit={handleSettleSubmit} className="space-y-4">
					<FormErrorBanner message={translateApiMessage(settleError)} />

					<div className="grid grid-cols-1 gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4 sm:grid-cols-3">
						<div>
							<p className="text-xs font-medium text-muted">
								{t("payoutSelectedItemsCount", { defaultValue: "Selected Items" })}
							</p>
							<p className="font-mono-num mt-1 text-base font-semibold text-foreground">
								{selectedItems.length}
							</p>
						</div>
						<div>
							<p className="text-xs font-medium text-muted">
								{t("payoutColGross", { defaultValue: "Gross" })}
							</p>
							<p className="font-mono-num mt-1 text-base font-semibold text-foreground">
								{formatCurrency(selectedGrossTotal, "DZD")}
							</p>
						</div>
						<div>
							<p className="text-xs font-medium text-muted">
								{t("payoutNetToPay", { defaultValue: "Net Payout" })}
							</p>
							<p className="font-mono-num mt-1 text-lg font-bold text-primary">
								{formatCurrency(selectedPayoutTotal, "DZD")}
							</p>
						</div>
					</div>

					<div>
						<label htmlFor="payout-payment-method" className="mb-1.5 block text-xs font-medium text-muted">
							{t("payoutPaymentMethodLabel", { defaultValue: "Payment Method" })}
						</label>
						<select
							id="payout-payment-method"
							data-label="payout-payment-method"
							value={paymentMethod}
							onChange={(e) => setPaymentMethod(e.target.value)}
							disabled={settling}
							className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						>
							<option value="cash">{formatPaymentMethod("cash")}</option>
							<option value="bank_transfer">{formatPaymentMethod("bank_transfer")}</option>
							<option value="ccp">{formatPaymentMethod("ccp")}</option>
							<option value="card">{formatPaymentMethod("card")}</option>
							<option value="wallet">{formatPaymentMethod("wallet")}</option>
						</select>
					</div>

					<div>
						<label htmlFor="payout-notes" className="mb-1.5 block text-xs font-medium text-muted">
							{t("payoutNotesLabel", { defaultValue: "Notes (optional)" })}
						</label>
						<textarea
							id="payout-notes"
							data-label="payout-notes"
							rows={3}
							value={payoutNotes}
							onChange={(e) => setPayoutNotes(e.target.value)}
							disabled={settling}
							placeholder={t("payoutNotesPlaceholder", {
								defaultValue: "Receipt note or transfer reference...",
							})}
							className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						/>
					</div>

					<div className="flex flex-wrap items-center justify-end gap-2 pt-2">
						<ActionButton
							type="button"
							variant="secondary"
							disabled={settling}
							onClick={() => setSettleDialogOpen(false)}
						>
							{t("cancel")}
						</ActionButton>
						<ActionButton
							type="submit"
							variant="primary"
							dataLabel="confirm-settle-payout"
							loading={settling}
							loadingText={t("payoutSettlingDots", { defaultValue: "Settling..." })}
							disabled={selectedItems.length === 0 || selectedPayoutTotal <= 0}
						>
							<CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
							<span>{t("payoutConfirmSettle", { defaultValue: "Confirm Payout" })}</span>
						</ActionButton>
					</div>
				</form>
			</Dialog>

			<div className="flex flex-col gap-6">
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					<div className="flex w-full flex-wrap items-center justify-end gap-2 lg:col-span-2">
						<ActionButton
							type="button"
							variant="secondary"
							dataLabel="generate-monthly-salary-csv"
							disabled={isLoading || !teacher?.groups?.length}
							onClick={generateCSV}
							className="w-full sm:w-auto"
						>
							<FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
							<span>{t("generateMonthlySalaryCsv")}</span>
						</ActionButton>
					</div>

					<div className="min-w-0">
						<DataTable
							title={t("groupsTitle")}
							headerActions={
								<div className="flex items-center gap-2">
									<IconButton
										tone="neutral"
										size="sm"
										aria-label={t("previousMonth")}
										onClick={() => setMonth((prev) => (prev - 1 + 12) % 12)}
									>
										<i className="fa-solid fa-chevron-left rtl:rotate-180" aria-hidden="true" />
									</IconButton>
									<span className="font-display min-w-24 text-center text-xs font-semibold text-foreground">
										{translateMonth(month + 1)}
									</span>
									<IconButton
										tone="neutral"
										size="sm"
										aria-label={t("nextMonth")}
										onClick={() => setMonth((prev) => (prev + 1) % 12)}
									>
										<i className="fa-solid fa-chevron-right rtl:rotate-180" aria-hidden="true" />
									</IconButton>
								</div>
							}
							loading={isLoading}
							skeletonRows={4}
							error={error}
							onRetry={reload}
							retryLabel={t("commonRetry")}
							columns={groupColumns}
							data={teacher?.groups ?? []}
							rowKey={(group, idx) => group.id ?? idx}
							getRowTone={(group) => (selected_group?.id === group.id ? "selected" : "default")}
							onRowClick={(group) =>
								setSelectedGroupId((prev) =>
									prev && String(prev) === String(group.id) ? null : group.id
								)
							}
							emptyMessage={t("noGroupsFound")}
						/>
					</div>

					<div className="min-w-0">
						<DataTable
							title={t("navStudents")}
							columns={studentColumns}
							data={selected_group?.id ? selected_group.students ?? [] : []}
							rowKey={(student, idx) => student.id ?? idx}
							onRowClick={
								selected_group?.id ? (student) => navigate(`/users/${student.user_id}`) : undefined
							}
							emptyMessage={
								selected_group?.id
									? t("noStudentsFound")
									: t("selectGroupToViewStudents")
							}
						/>
					</div>
				</div>

				{/* Traced Teacher Payouts Ledger */}
				<div
					data-label="teacher-payouts-section"
					className="flex flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
				>
					<div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
						<div className="min-w-0">
							<h3 className="font-display text-base font-semibold text-foreground">
								{t("payoutsSectionTitle", { defaultValue: "Traced Teacher Payouts" })}
							</h3>
							<p className="mt-0.5 text-xs text-muted">
								{t("payoutsSectionSubtitle", {
									defaultValue:
										"Track collected tuition, teacher earnings, settled payouts, and unpaid balances.",
								})}
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-2">
							<SegmentedTabs
								activeId={payoutScope}
								onChange={setPayoutScope}
								items={[
									{
										id: "all",
										dataLabel: "payout-scope-all",
										label: t("payoutScopeAllMonths", { defaultValue: "All Months" }),
									},
									{
										id: "month",
										dataLabel: "payout-scope-month",
										label: `${t("payoutScopeSelectedMonth", { defaultValue: "Selected Month" })} (${translateMonth(month + 1)})`,
									},
								]}
							/>
							<ActionButton
								type="button"
								variant="secondary"
								size="sm"
								dataLabel="export-teacher-payouts-csv"
								loading={exportingCsv}
								disabled={payoutsLoading || !teacherId}
								onClick={handleExportLedgerCsv}
							>
								<Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("payoutExportExcelCsv", { defaultValue: "Export Excel / CSV" })}</span>
							</ActionButton>
							{canManagePayouts ? (
								<ActionButton
									type="button"
									variant="primary"
									size="sm"
									dataLabel="open-settle-payout"
									disabled={
										payoutsLoading ||
										settling ||
										selectedItems.length === 0 ||
										selectedPayoutTotal <= 0
									}
									onClick={() => {
										setSettleError("");
										setSettleDialogOpen(true);
									}}
								>
									<Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
									<span>{t("payoutSettleButton", { defaultValue: "Settle Payout" })}</span>
								</ActionButton>
							) : null}
						</div>
					</div>

					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
						<KpiCard
							label={t("payoutGrossCollected", { defaultValue: "Gross Collected" })}
							value={formatCurrency(summaryData?.gross_collected ?? 0, "DZD")}
							icon={Wallet}
						/>
						<KpiCard
							label={t("payoutEarnedShare", { defaultValue: "Earned Share" })}
							value={formatCurrency(summaryData?.earned_total ?? 0, "DZD")}
							icon={Banknote}
							detailTone="primary"
						/>
						<KpiCard
							label={t("payoutAlreadyPaid", { defaultValue: "Already Paid" })}
							value={formatCurrency(summaryData?.already_paid ?? 0, "DZD")}
							icon={CheckCircle2}
							detailTone="success"
						/>
						<KpiCard
							label={t("payoutUnpaidBalance", { defaultValue: "Unpaid Balance" })}
							value={formatCurrency(summaryData?.unpaid_balance ?? 0, "DZD")}
							detailTone={(summaryData?.unpaid_balance ?? 0) > 0 ? "warning" : "success"}
						/>
					</div>

					<DataTable
						title={t("payoutUnpaidItemsTitle", { defaultValue: "Unpaid Items Breakdown" })}
						dataLabel="teacher-unpaid-items-table"
						loading={payoutsLoading}
						skeletonRows={3}
						error={translateApiMessage(payoutsError)}
						onRetry={loadPayoutLedger}
						retryLabel={t("commonRetry")}
						columns={unpaidColumns}
						data={unpaidItems}
						rowKey={(item) => item.source_id}
						emptyMessage={t("payoutUnpaidItemsEmpty", {
							defaultValue: "All earned items for this filter have been settled.",
						})}
					/>

					<DataTable
						title={t("payoutHistoryTitle", { defaultValue: "Payout History" })}
						dataLabel="teacher-payout-history-table"
						loading={payoutsLoading}
						skeletonRows={3}
						columns={historyColumns}
						data={payoutHistory}
						rowKey={(payout) => payout.id}
						getRowTone={(payout) => (payout.status === "voided" ? "danger" : "default")}
						emptyMessage={t("payoutHistoryEmpty", {
							defaultValue: "No payouts recorded yet.",
						})}
					/>
				</div>
			</div>
		</SafeBoundary>
	);
}
