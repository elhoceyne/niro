import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { IconButton } from "@/Components/UI/Primitives";

const optionLabel = (option, unnamedLabel = "Unnamed option") => {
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
  return level || option.name || option.email || unnamedLabel;
};

export const SelectOption = ({
  onChange,
  data,
  value: controlledValue,
  placeholder,
  page = 1,
  setPage,
  withPagination = false,
  lastPage = 1,
  setSearch,
  disabled = false,
  dataLabel,
  "data-label": dataLabelAttr,
}) => {
  const { t } = useTranslation();
  const resolvedPlaceholder = placeholder ?? t("selectDefaultPlaceholder", { defaultValue: "Select..." });
  const unnamedOptionLabel = t("selectUnnamedOption", { defaultValue: "Unnamed option" });
  const baseLabel = dataLabelAttr || dataLabel || resolvedPlaceholder;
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
      optionLabel(option, unnamedOptionLabel).toLowerCase().includes(term)
    );
  }, [safeData, withPagination, localSearch, unnamedOptionLabel]);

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
    if (!showMenu) return undefined;
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setShowMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showMenu]);

  return (
    <div
      className="relative flex w-full overflow-visible"
      data-label={baseLabel}
      ref={menuRef}
    >
      <button
        type="button"
        role="combobox"
        aria-label={!selectedOption?.id ? resolvedPlaceholder : optionLabel(selectedOption, unnamedOptionLabel)}
        aria-expanded={showMenu}
        aria-haspopup="listbox"
        data-label={`${baseLabel}-trigger`}
        disabled={disabled}
        onClick={(event) => {
          event.preventDefault();
          if (!disabled) setShowMenu((prev) => !prev);
        }}
        className="inline-flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-start text-sm leading-none text-foreground transition-colors hover:border-md-outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={`truncate ${!selectedOption?.id ? "text-muted" : "text-foreground"}`}>
          {!selectedOption?.id ? resolvedPlaceholder : optionLabel(selectedOption, unnamedOptionLabel)}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${showMenu ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {showMenu && (
        <div
          role="listbox"
          data-label={`${baseLabel}-menu`}
          className="absolute start-0 top-full z-50 mt-1.5 flex w-full min-w-[220px] flex-col gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-lowest p-2.5"
        >
          <div>
            <div className="flex h-9 w-full items-center gap-2 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground transition-colors focus-within:border-primary focus-within:bg-md-surface-lowest focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-primary/25">
              <Search className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                type="text"
                value={localSearch}
                aria-label={t("selectSearchOptions", { defaultValue: "Search options" })}
                data-label={`${baseLabel}-search`}
                placeholder={t("searchPlaceholder")}
                onChange={(event) => {
                  const val = event.target.value;
                  setLocalSearch(val);
                  if (withPagination) {
                    setSearch?.(val);
                  }
                }}
                className="w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted focus:outline-none"
                autoFocus
              />
              {localSearch ? (
                <IconButton
                  tone="neutral"
                  size="sm"
                  aria-label={t("clearSearchAria", { defaultValue: "Clear search" })}
                  className="h-5! w-5! border-0! bg-transparent!"
                  onClick={() => {
                    setLocalSearch("");
                    if (withPagination) setSearch?.("");
                  }}
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </IconButton>
              ) : null}
            </div>
            {filteredOptions.length === 0 && (
              <div className="px-2 py-3 text-center text-xs text-muted">
                {t("commonNoResults")}
              </div>
            )}
          </div>

          <div className="flex max-h-48 w-full flex-col gap-1 overflow-y-auto py-1">
            {filteredOptions.map((option, idx) => {
              const active = isSelected(option);
              const itemLabel = optionLabel(option, unnamedOptionLabel);
              return (
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-label={itemLabel}
                  key={option.id ?? idx}
                  onClick={() => onItemClick(option)}
                  className={`inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 py-2 text-start text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
                    active
                      ? "bg-md-secondary-container font-medium text-md-on-secondary-container"
                      : "bg-transparent text-foreground hover:bg-md-surface-high"
                  }`}
                >
                  <span className="truncate">{itemLabel}</span>
                  {active ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

          {withPagination && setPage && (
            <div className="flex items-center justify-between gap-3 border-t border-md-outline-variant pt-2 text-xs text-muted">
              <span className="font-mono-num">
                {t("paginationPageOf", {
                  defaultValue: "Page {{page}} / {{total}}",
                  page,
                  total: lastPage || 1,
                })}
              </span>
              <div className="flex items-center gap-1.5">
                <IconButton
                  tone="neutral"
                  size="sm"
                  aria-label={t("paginationPrevPage", { defaultValue: "Previous page" })}
                  disabled={page <= 1}
                  onClick={(event) => {
                    event.preventDefault();
                    setPage((prev) => Math.max(1, prev - 1));
                  }}
                >
                  <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                </IconButton>
                <IconButton
                  tone="neutral"
                  size="sm"
                  aria-label={t("paginationNextPage", { defaultValue: "Next page" })}
                  disabled={page >= lastPage}
                  onClick={(event) => {
                    event.preventDefault();
                    setPage((prev) => prev + 1);
                  }}
                >
                  <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SelectOption;
