import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import chroma from "chroma-js";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { TicketChair } from "../Amphitheaters/TicketChair";
import { useTicketMutation } from "@/hooks/useTickets.js";
import { fetchStudents } from "@/services/students.js";
import { fetchAllDawarats } from "@/services/dawarat.js";
import { ActionButton, FieldError, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { nonNegativeNumberSchema, validateSchema } from "@/utils/validation.js";

const idSchema = (label) =>
	z
		.union([z.string(), z.number()], { required_error: `${label} is required` })
		.transform((val) => String(val ?? "").trim())
		.refine((val) => val.length > 0, `${label} is required`);

const ticketSchema = z.object({
	dawarat_id: idSchema("Dawarat"),
	student_id: idSchema("Student"),
	discount: nonNegativeNumberSchema("Discount"),
});

export function TicketForm({ action, data, hide, getDawarat }) {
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
			{studentForm && (
				<FormModal
					hide={() => {
						setStudentForm(false);
						loadStudents();
					}}
					title="Student Form"
				>
					<StudentForm
						hide={() => {
							setStudentForm(false);
							loadStudents();
						}}
						action="add"
					/>
				</FormModal>
			)}
			<div className="flex-auto p-4">
				<form onSubmit={handleSubmit} noValidate>
					<FormErrorBanner message={bannerError} className="mb-3" />
					<div className="flex flex-wrap">
						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold">Dawarat</label>
							<SelectOption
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

						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold">Student</label>
							<div className="flex flex-row gap-4 items-center">
								<SelectOption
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
								<button
									className="w-fit px-4 py-2 items-center text-foreground bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
									type="button"
									onClick={() => setStudentForm(true)}
								>
									Add
								</button>
							</div>
							<FieldError error={fieldErrors.student_id} />
						</div>

						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold" htmlFor="ticket-discount">
								Discount | {dawarat?.price_per_month ? `(NB: The Price: ${dawarat.price_per_month}.00 DA)` : ""}
							</label>
							<input
								id="ticket-discount"
								placeholder="Discount"
								className="my-2 p-2 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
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
							<div className="w-full my-2">
								<label className="block uppercase text-foreground font-bold">Amphi</label>
								<SafeBoundary variant="section" title="Seating preview error">
									<div className="overflow-auto w-full my-4 h-full">
										<div className="flex scroll-auto m-auto flex-col flex-nowrap overflow-auto w-fit">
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
					</div>
					<div className="flex justify-center w-full my-4">
						<ActionButton
							type="submit"
							loading={isPending}
							loadingText="Saving..."
							className="w-full py-2.5 font-bold uppercase"
						>
							Save
						</ActionButton>
					</div>
				</form>
			</div>
		</>
	);
}
