import { useState } from "react";
import { PresenceSheet } from "./PresenceSheet";
import { PresenceForm } from "./PresenceForm";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { useDawaratPresenceSheets, dawaratPresenceSheetsAtom } from "@/hooks/useDawaratSessions.js";
import { useAtom } from "jotai";
import { FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

export function Attendance() {
	const [ids, setIds] = useAtom(dawaratPresenceSheetsAtom);
	const [search] = useState("");
	const [form, setForm] = useState(false);
	const { presences, isLoading, error, reload: getPresences } = useDawaratPresenceSheets(search);

	return (
		<SafeBoundary variant="section" title="Attendance error">
			{form && (
				<FormModal hide={() => setForm(false)} title="Presence Sessions">
					<PresenceForm presences={presences} setIds={setIds} ids={ids} />
				</FormModal>
			)}
			<div className="flex flex-col gap-4 w-full">
				<div className="w-1/2 flex flex-row gap-4 items-center">
					<button
						type="button"
						className="my-2 py-2 px-4 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface w-fit ease-linear transition-all duration-150"
						onClick={() => setForm(true)}
					>
						<i className="fa-solid fa-add" />
					</button>
					<h4 className="font-bold">Presence Sheets</h4>
				</div>
			</div>
			<FormErrorBanner message={error} className="my-2" />
			<div className="w-full flex flex-col">
				{isLoading && presences.length === 0 ? (
					<TableSkeleton rows={4} columns={4} />
				) : (
					<div className="w-full md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5 grid-cols-1 grid gap-4">
						{presences.map((presence) => (
							<PresenceSheet
								key={presence.id}
								getPresences={getPresences}
								presence={presence}
								setIds={setIds}
								ids={ids}
							/>
						))}
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
