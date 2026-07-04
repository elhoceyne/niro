import { useEffect, useState } from "react";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Loading } from "@/Components/Loaders/Loading";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { TicketChair } from "../Amphitheaters/TicketChair";
import chroma from "chroma-js";
import { useTicketMutation } from "@/hooks/useTickets.js";
import { fetchStudents } from "@/services/students.js";
import { fetchAllDawarats } from "@/services/dawarat.js";

export function TicketForm({ action, data, hide }) {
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

	const { dispatch, isPending } = useTicketMutation(action, data, hide);

	useEffect(() => {
		fetchStudents({ page: studentPage }).then((res) => {
			setStudents((res.data ?? []).map((item) => ({
				...item,
				label: item.user?.firstname ? `${item.user.firstname} ` : "",
			})));
			setLastStudentPage(res.last_page ?? 1);
		}).catch(() => { });
	}, [studentPage]);

	useEffect(() => {
		fetchAllDawarats({ page: groupPage }).then((res) => {
			setGroups((res.data ?? []).map((item) => ({
				...item,
				label: `${item.module ? item.module + " " : ""}${item.teacher?.user?.firstname ? item.teacher.user.firstname + " " : ""}`,
			})));
			setLastGroupPage(res.last_page ?? 1);
		}).catch(() => { });
	}, [groupPage]);

	useEffect(() => {
		if (dawarat?.amphi) {
			const updatedChairs = Array.from({ length: dawarat.amphi.nb_rows }, () =>
				Array.from({ length: dawarat.amphi.nb_columns }, () => ({ selected: false, selecting: false, color: null }))
			);
			const randomHue = Math.random() * (230 - 120) + 120;
			dawarat.amphi?.sections?.forEach((section) => {
				const color = chroma.hsl(randomHue, 0.8, 0.45).hex().toUpperCase();
				for (let i = section.starting_row; i <= section.ending_row; i++) {
					for (let j = section.starting_column; j <= section.ending_column; j++) {
						if (i < dawarat.amphi.nb_rows && j < dawarat.amphi.nb_columns) {
							updatedChairs[i][j].color = chairs[i]?.[j]?.color || color;
							updatedChairs[i][j].selected = true;
						}
					}
				}
			});
			if (action === "edit" && data?.row != null && data?.seat != null) {
				updatedChairs[data.row][data.seat].selecting = true;
			}
			Object.values(dawarat.tickets ?? {}).forEach((t) => {
				if (t.status === "paid" && updatedChairs[t.row]?.[t.seat]) {
					updatedChairs[t.row][t.seat].selected = false;
					updatedChairs[t.row][t.seat].color = null;
				}
			});
			setChairs(updatedChairs);
		}
	}, [dawarat]);

	useEffect(() => {
		if (action === "edit" && data) {
			setRow(data.row);
			setSeat(data.seat);
			setStudentId(data.student_id);
			setDawarat(data.dawarat);
			setDiscount(data.discount);
		}
	}, []);

	const handleClick = (r, c) => {
		setChairs((prev) => prev.map((rowArr, rIdx) =>
			rowArr.map((chair, cIdx) => ({
				...chair,
				selecting: rIdx === r && cIdx === c && chair.selected,
			}))
		));
		setRow(r);
		setSeat(c);
	};

	return (
		<>
			{studentForm && (
				<FormModal hide={() => setStudentForm(false)} title="Student Form">
					<StudentForm
						hide={() => setStudentForm(false)}
						action="add"
					/>
				</FormModal>
			)}
			<div className="flex-auto p-4">
				<form>
					<div className="flex flex-wrap">
						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold">Dawarat</label>
							<SelectOption onChange={setDawarat} data={groups} page={groupPage} setPage={setGroupPage} withPagination lastPage={lastGroupPage} />
						</div>
						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold">Student</label>
							<div className="flex flex-row gap-4 items-center">
								<SelectOption onChange={(option) => setStudentId(option.id)} data={students} page={studentPage} setPage={setStudentPage} withPagination lastPage={lastStudentPage} />
								<button
									className="w-fit px-4 py-2 items-center text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
									type="button"
									onClick={() => setStudentForm(true)}
								>
									Add
								</button>
							</div>
						</div>
						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold">
								Discount | {dawarat?.price_per_month ? `(NB: The Price: ${dawarat.price_per_month}.00 DA)` : ""}
							</label>
							<input
								placeholder="Discount"
								className="my-2 p-2 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								value={discount}
								onChange={(e) => setDiscount(e.target.value)}
								type="number"
								onWheel={(e) => e.target.blur()}
							/>
						</div>
						{dawarat?.amphi && (
							<div className="w-full my-2">
								<label className="block uppercase text-foreground font-bold">Amphi</label>
								<div className="overflow-auto w-full my-4 h-full">
									<div className="flex scroll-auto m-auto flex-col flex-nowrap overflow-auto w-fit">
										{chairs?.map((rows, rowIndex) => (
											<div key={rowIndex} className="flex">
												{rows.map((col, colIndex) => (
													<TicketChair key={colIndex} row={rowIndex} col={colIndex} onClick={handleClick} chairs={chairs} />
												))}
											</div>
										))}
									</div>
								</div>
							</div>
						)}
					</div>
					<div className="flex justify-center w-full my-4">
						<button
							className="w-full px-4 py-2 items-center text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
							type="button"
							onClick={() => dispatch({ row, seat, discount, location: "", student_id, dawarat_id: dawarat.id })}
							disabled={isPending}
						>
							{isPending ? <Loading width="20px" height="20px" color="white" weight="2px" /> : "Save"}
						</button>
					</div>
				</form>
			</div>
		</>
	);
}
