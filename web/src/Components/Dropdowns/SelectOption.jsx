import React, { useEffect, useMemo, useRef, useState } from "react";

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

export const SelectOption = ({
  onChange,
  data,
  value: controlledValue,
  placeholder = "Select...",
  page = 1,
  setPage,
  withPagination = false,
  lastPage = 1,
  setSearch,
  disabled = false,
}) => {
  const [internalValue, setInternalValue] = useState({});
  const [localSearch, setLocalSearch] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);

  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const selectedOption = useMemo(() => {
    if (controlledValue === undefined) return internalValue;
    if (controlledValue && typeof controlledValue === "object") {
      return controlledValue;
    }
    if (controlledValue === "" || controlledValue === null) {
      return {};
    }
    return safeData.find((opt) => String(opt.id) === String(controlledValue)) || { id: controlledValue, label: String(controlledValue) };
  }, [controlledValue, internalValue, safeData]);

  const filteredOptions = useMemo(() => {
    if (withPagination || !localSearch.trim()) return safeData;
    const term = localSearch.toLowerCase();
    return safeData.filter((option) =>
      optionLabel(option).toLowerCase().includes(term)
    );
  }, [safeData, withPagination, localSearch]);

  const isSelected = (option) =>
    selectedOption?.id !== undefined &&
    selectedOption?.id !== "" &&
    String(selectedOption.id) === String(option.id);

  const onItemClick = (option) => {
    if (isSelected(option)) {
      setInternalValue({});
      onChange?.({ id: "" });
    } else {
      setInternalValue(option);
      onChange?.(option);
      setShowMenu(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative flex w-full overflow-visible" ref={menuRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={(event) => {
          event.preventDefault();
          if (!disabled) setShowMenu((prev) => !prev);
        }}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-start text-sm text-foreground transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={!selectedOption?.id ? "text-placeholder" : "text-foreground"}>
          {!selectedOption?.id ? placeholder : optionLabel(selectedOption)}
        </span>
        <i className={`fa-solid fa-chevron-down text-xs text-muted transition-transform ${showMenu ? "rotate-180" : ""}`} />
      </button>

      {showMenu && (
        <div className="absolute start-0 top-full z-50 mt-1.5 flex w-full min-w-[220px] flex-col gap-2 rounded-xl border border-border bg-surface p-2 shadow-xl">
          <div>
            <input
              type="text"
              value={localSearch}
              placeholder="Search..."
              onChange={(event) => {
                const val = event.target.value;
                setLocalSearch(val);
                if (withPagination) {
                  setSearch?.(val);
                }
              }}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-1.5 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
              autoFocus
            />
            {filteredOptions.length === 0 && (
              <div className="px-2 py-3 text-center text-xs text-muted">
                No results found
              </div>
            )}
          </div>

          <div className="flex max-h-48 w-full flex-col gap-1 overflow-y-auto py-1">
            {filteredOptions.map((option, idx) => {
              const active = isSelected(option);
              return (
                <button
                  type="button"
                  key={option.id ?? idx}
                  onClick={() => onItemClick(option)}
                  className={`w-full cursor-pointer rounded-lg px-3 py-2 text-start text-sm transition-colors ${
                    active
                      ? "bg-primary font-medium text-on-primary"
                      : "bg-transparent text-foreground hover:bg-surface-elevated"
                  }`}
                >
                  {optionLabel(option)}
                </button>
              );
            })}
          </div>

          {withPagination && setPage && (
            <div className="flex items-center justify-between gap-3 border-t border-border pt-2 text-xs text-muted">
              <span>
                Page {page} / {lastPage || 1}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    setPage((prev) => Math.max(1, prev - 1));
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-canvas text-foreground hover:bg-accent disabled:opacity-40"
                  disabled={page <= 1}
                >
                  <i className="fa-solid fa-chevron-left text-[10px]" />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    setPage((prev) => prev + 1);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-canvas text-foreground hover:bg-accent disabled:opacity-40"
                  disabled={page >= lastPage}
                >
                  <i className="fa-solid fa-chevron-right text-[10px]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SelectOption;
