import { useState } from "react";
import { PresenceSheet } from "./PresenceSheet.jsx";
import { PresenceForm } from "./PresenceForm.jsx";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { useDawaratPresenceSheets, dawaratPresenceSheetsAtom } from "@/hooks/useDawaratSessions.js";
import { useAtom } from "jotai";

export function Attendance() {
	const [ids, setIds] = useAtom(dawaratPresenceSheetsAtom);
	const [search] = useState("");
	const [form, setForm] = useState(false);
	const { presences, reload: getPresences } = useDawaratPresenceSheets(search);

	return (
		<>
			{form && (
				<FormModal hide={() => setForm(false)} title="Presence Sessions">
					<PresenceForm presences={presences} setIds={setIds} ids={ids} />
				</FormModal>
			)}
			<div className="flex flex-col gap-4 w-full">
				<div className="flex flex-row gap-4 bg-white rounded-lg shadow p-4">
					<div className="w-1/2 flex flex-row gap-4">
						<button
							className="my-2 py-2 px-4 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow hover:bg-slate-100 w-fit ease-linear transition-all duration-150"
							onClick={() => setForm(true)}
						>
							<i className="fa-solid fa-add" />
						</button>
						<h4 className="font-bold">Presence Sheets</h4>
					</div>
				</div>
				<div className="w-full flex flex-col">
					<div className="w-full md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5 grid-cols-1 grid gap-4">
						{presences.map((presence, idx) => (
							<PresenceSheet
								key={idx}
								getPresences={getPresences}
								presence={presence}
								setIds={setIds}
								ids={ids}
							/>
						))}
					</div>
				</div>
			</div>
		</>
	);
}
