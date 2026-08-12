import React, { useEffect, useRef, useState } from "react";

const optionLabel = (option) => {
	if (!option) return "";
	if (typeof option.label === "string" && option.label.trim()) return option.label;

	const user = option.user ?? option.student?.user ?? option.teacher?.user;
	const person = [user?.firstname, user?.lastname].filter(Boolean).join(" ");
	if (person) return person;

	const ownPerson = [option.firstname, option.lastname].filter(Boolean).join(" ");
	if (ownPerson) return ownPerson;

	const group = [option.name, option.module, option.type].filter(Boolean).join(" ");
	if (group) return group;

	const level = [option.education, option.year, option.specialty].filter(Boolean).join(" ");
	return level || option.name || option.email || "Unnamed option";
};

export const SelectOption = ({ onChange, data, page, setPage, withPagination, lastPage, setSearch }) => {
	const [value, setValue] = useState({});
	const [showMenu, setShowMenu] = useState(false);
	const [options, setOptions] = useState([]);

	const menuRef = useRef(null);

	const onItemClick = (option) => {
		if (isSelected(option)) {
			setValue({});
			onChange({ id: "" });
		} else {
			setValue(option);
			onChange(option);
			setShowMenu(false);
		}
	};

	const isSelected = (option) => {
		return value.id === option.id;
	};

	useEffect(() => {
		setOptions(Array.isArray(data) ? data : []);
	}, [data]);

	useEffect(() => {
		const handleClickOutside = (event) => {
			if (menuRef.current && !menuRef.current.contains(event.target)) {
				setShowMenu(false);
			}
		};

		document.addEventListener("mousedown", handleClickOutside);

		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
		};
	}, []);

	return (
		<>
			<div className="relative w-full flex overflow-visible" ref={menuRef}>
				<div
					onClick={(event) => {
						event.preventDefault();
						setShowMenu(!showMenu);
					}}
					className="flex flex-row items-center justify-between bg-canvas p-2 rounded-lg shadow  cursor-pointer w-full"
				>
					<div className="flex flex-row flex-wrap">{!value?.id ? "Select..." : optionLabel(value)}</div>
					<div className="text-foreground font-bold">
						<i className="fa-solid fa-chevron-down"></i>
					</div>
				</div>
				{showMenu && (
					<div className="absolute top-0  bg-canvas p-2 gap-2  rounded-lg shadow ease-linear transition-all duration-150  z-50 flex flex-col min-w-fit  w-full   ">
						<div>
							<input
								onChange={(event) => {
									if (withPagination) {
										setSearch(event.target.value);
									} else {
										const temp = (Array.isArray(data) ? data : []).filter((option) =>
											optionLabel(option).toLowerCase().includes(event.target.value.toLowerCase()),
										);
										setOptions(temp);
									}
								}}
								className="rounded-lg  p-2  w-full"
								autoFocus={true}
							/>
							{options && options.length !== 0 ? "" : <div className="  ">No results...</div>}
						</div>
						<div className="max-h-48 py-2 overflow-y-auto min-w-fit w-full whitespace-nowrap flex gap-2 flex-col">
							{options?.map((option, id) => (
								<div
									onClick={(e) => {
										onItemClick(option);
									}}
									key={id}
									className={`  p-2 w-full rounded-lg bg-surface cursor-pointer ${isSelected(option) && "text-foreground bg-primary!"}`}
								>
									{optionLabel(option)}
								</div>
							))}
						</div>
						{withPagination && (
							<div className="flex justify-between items-center gap-4">
								<p>{page}</p>
								<div className="flex gap-2">
									<button
										onClick={(event) => {
											event.preventDefault();
											setPage((prev) => {
												return prev - 1;
											});
										}}
										className="flex items-center justify-center p-2 rounded-lg shadow bg-canvas"
										disabled={page <= 1}
									>
										<i className="fa-solid fa-chevron-left"></i>
									</button>
									<button
										onClick={(event) => {
											event.preventDefault();

											setPage((prev) => {
												return prev + 1;
											});
										}}
										className="flex items-center justify-center p-2 rounded-lg shadow bg-canvas"
										disabled={page >= lastPage}
									>
										<i className="fa-solid fa-chevron-right"></i>
									</button>
								</div>
							</div>
						)}
					</div>
				)}
			</div>
		</>
	);
};

export default SelectOption;
