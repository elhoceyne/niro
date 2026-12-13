import { useState } from "react";
import FormModal from "@/Components/Dropdowns/FormModal";
import { AmphiForm } from "./AmphiForm";
import { useAmphitheaters, useDeleteAmphitheater } from "@/hooks/useAmphitheaters.js";
import { FormErrorBanner, InlineSpinner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

export function Amphitheaters() {
	const [sortBy] = useState("created_at");
	const [sortDirection] = useState("desc");
	const [search] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	const { isLoading, error } = useAmphitheaters({ sortBy, sortDirection, search, group_id, student_id });
	const { optimisticAmphitheaters, deleteAmphitheater, deletingId } = useDeleteAmphitheater();

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [selected, setSelected] = useState(null);

	const showForm = (action, data = null) => {
		setMethod(action);
		setSelected(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	return (
		<SafeBoundary variant="section" title="Amphitheaters error">
			{form && (
				<FormModal hide={hide} title="Amphitheater Form">
					<AmphiForm action={method} data={selected} hide={hide} />
				</FormModal>
			)}
			<h4 className="font-bold">Amphitheaters</h4>
			<FormErrorBanner message={error} className="my-2" />

			<div className="break-words my-4 w-full shadow-lg h-fit overflow-auto border-0">
				{isLoading && optimisticAmphitheaters.length === 0 ? (
					<TableSkeleton rows={5} columns={4} />
				) : (
					<div className="w-full">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">name</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">capacity</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">location</th>
									<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground">
										<button
											type="button"
											className="w-full ease-linear"
											onClick={() => showForm("add")}
										>
											Add <i className="fa-solid fa-plus" />
										</button>
									</th>
								</tr>
							</thead>
							<tbody>
								{optimisticAmphitheaters?.map((amphi) => {
									const isDeleting = deletingId === amphi.id;
									return (
										<tr key={amphi.id} className="bg-canvas bg-surface">
											<td className="whitespace-nowrap border-accent text-left align-middle">{amphi.name}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{amphi.capacity}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{amphi.location}</td>
											<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
												<button
													type="button"
													disabled={deletingId !== null}
													onClick={() => showForm("edit", amphi)}
													className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
												>
													<i className="fa-solid fa-pen-to-square" />
												</button>
												<button
													type="button"
													disabled={deletingId !== null}
													onClick={() => deleteAmphitheater(amphi.id)}
													className="text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
												>
													{isDeleting ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-trash" />}
												</button>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
