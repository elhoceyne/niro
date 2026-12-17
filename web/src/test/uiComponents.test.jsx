import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import i18n from "@/config/i18n.js";
import {
  BrandKitModal,
  NIRO_SLOGAN,
  NiroBrandLogo,
  NiroIcon,
  NiroWordmark,
} from "@/Components/Brand/NiroBrand";
import { OtpCodeInput } from "@/Components/UI/OtpCodeInput";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { SessionPriceStepper } from "@/Components/UI/SessionPriceStepper";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import {
  ActionButton,
  DetailSkeleton,
  FieldError,
  FormErrorBanner,
  TableSkeleton,
} from "@/Components/Resilience";
import {
  DataTableShell,
  IconButton,
  Table,
  TableActionsCell,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/Components/UI/Primitives";

function renderWithI18n(ui) {
  return render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);
}

function ControlledOtp({ hasError = false, initial = "" }) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <OtpCodeInput value={value} onChange={setValue} hasError={hasError} />
      <span data-testid="otp-value">{value}</span>
    </div>
  );
}

describe("UI, Brand, Resilience, Theme, and OTP components", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    cleanup();
  });

  it("NiroBrand renders pure-SVG icon, wordmark, lockup with dir='ltr', and BrandKitModal", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { container } = renderWithI18n(
      <div>
        <NiroIcon size={32} variant="primary" />
        <NiroIcon size={48} variant="tile" />
        <NiroWordmark height={28} variant="primary" />
        <NiroBrandLogo size="md" showIcon />
        <BrandKitModal open={true} onClose={onClose} />
      </div>
    );

    expect(screen.getAllByLabelText("Niro Mark").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByLabelText("Niro App Icon").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByLabelText("NIRO.").length).toBeGreaterThanOrEqual(2);

    // Zero <text> elements in brand SVGs (pure geometric vector paths)
    expect(container.querySelectorAll("svg text").length).toBe(0);

    // NiroBrandLogo enforces dir="ltr"
    const lockupSpan = container.querySelector('span[dir="ltr"]');
    expect(lockupSpan).not.toBeNull();

    // BrandKitModal renders dialog, bilingual slogans, and triggers close
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(NIRO_SLOGAN.en)).toBeInTheDocument();
    expect(screen.getByText(NIRO_SLOGAN.ar)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: i18n.t("close") }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("OtpCodeInput renders 6 inputs, advances focus, handles Backspace, Arrow keys, paste, and error styling", async () => {
    const { rerender } = render(<ControlledOtp />);
    const inputs = screen.getAllByRole("textbox");
    expect(inputs).toHaveLength(6);

    // Typing advances focus
    inputs[0].focus();
    fireEvent.change(inputs[0], { target: { value: "1" } });
    expect(screen.getByTestId("otp-value")).toHaveTextContent("1");
    expect(document.activeElement).toBe(inputs[1]);

    // ArrowRight & ArrowLeft navigation
    fireEvent.keyDown(inputs[1], { key: "ArrowRight" });
    expect(document.activeElement).toBe(inputs[2]);
    fireEvent.keyDown(inputs[2], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(inputs[1]);

    // Backspace on empty cell moves focus back
    fireEvent.keyDown(inputs[1], { key: "Backspace" });
    expect(document.activeElement).toBe(inputs[0]);

    // Paste fills 6 digits and focuses last slot
    fireEvent.paste(inputs[0], {
      clipboardData: {
        getData: () => "654321",
      },
    });
    expect(screen.getByTestId("otp-value")).toHaveTextContent("654321");
    expect(document.activeElement).toBe(inputs[5]);

    // Error styling
    rerender(<ControlledOtp hasError={true} initial="12" />);
    const errorInputs = screen.getAllByRole("textbox");
    expect(errorInputs[0].className).toContain("border-danger");
  });

  it("ThemeSwitcher toggles light and dark mode on documentElement and localStorage", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("theme", "light");

    renderWithI18n(<ThemeSwitcher showLabel />);
    const button = screen.getByRole("button");

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    await user.click(button);
    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    await user.click(button);
    expect(window.localStorage.getItem("theme")).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  it("ActionButton handles loading, aria-busy, disabled state, and click suppression", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <ActionButton onClick={onClick} loadingText="Saving...">
        Save
      </ActionButton>
    );

    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).not.toBeDisabled();
    expect(btn).not.toHaveAttribute("aria-busy");

    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <ActionButton onClick={onClick} loading={true} loadingText="Saving...">
        Save
      </ActionButton>
    );

    const busyBtn = screen.getByRole("button", { name: /Saving\.\.\./i });
    expect(busyBtn).toBeDisabled();
    expect(busyBtn).toHaveAttribute("aria-busy", "true");
    await user.click(busyBtn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("FormErrorBanner and FieldError render alerts only when errors are present", () => {
    const { container, rerender } = render(
      <div>
        <FormErrorBanner message="" />
        <FieldError error="" />
      </div>
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();

    rerender(
      <div>
        <FormErrorBanner message="Invalid credentials" />
        <FieldError error="Email is required" />
      </div>
    );

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveTextContent("Invalid credentials");
    expect(alerts[1]).toHaveTextContent("Email is required");
  });

  it("FormModal uses deterministic width and fixedHeight without w-fit", () => {
    const hide = vi.fn();
    const { rerender } = render(
      <FormModal hide={hide} title="Group Info" size="xl" fixedHeight>
        <div>Modal Body</div>
      </FormModal>
    );

    const dialog = screen.getByRole("dialog", { name: "Group Info" });
    const panel = dialog.firstElementChild;
    expect(panel.className).toContain("w-[min(68rem,calc(100vw-2rem))]");
    expect(panel.className).toContain("h-[min(85dvh,800px)]");
    expect(panel.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(panel.className).not.toContain("w-fit");

    rerender(
      <FormModal hide={hide} title="Filter" size="sm">
        <div>Filter Body</div>
      </FormModal>
    );
    const smallPanel = screen.getByRole("dialog", { name: "Filter" }).firstElementChild;
    expect(smallPanel.className).toContain("w-[min(28rem,calc(100vw-2rem))]");
    expect(smallPanel.className).not.toContain("w-fit");
  });

  it("ActionButton size='icon' and IconButton center icons cleanly and swap to spinner on loading", () => {
    const { rerender } = render(
      <div>
        <ActionButton size="icon" aria-label="Delete item">
          <i className="fa-solid fa-trash" />
        </ActionButton>
        <IconButton tone="warning" size="md" aria-label="Edit item">
          <i className="fa-solid fa-pen-to-square" />
        </IconButton>
      </div>
    );

    const actionIconBtn = screen.getByRole("button", { name: "Delete item" });
    expect(actionIconBtn.className).toContain("h-8 w-8 p-0");
    expect(actionIconBtn.className).not.toContain("px-3.5");
    expect(actionIconBtn.className).not.toContain("py-2");

    const iconBtn = screen.getByRole("button", { name: "Edit item" });
    expect(iconBtn.className).toContain("inline-flex");
    expect(iconBtn.className).toContain("items-center");
    expect(iconBtn.className).toContain("justify-center");
    expect(iconBtn.className).toContain("border-warning/30");

    rerender(
      <div>
        <ActionButton size="icon" loading aria-label="Delete item">
          <i className="fa-solid fa-trash" />
        </ActionButton>
        <IconButton tone="warning" size="md" loading aria-label="Edit item">
          <i className="fa-solid fa-pen-to-square" />
        </IconButton>
      </div>
    );

    expect(screen.getByRole("button", { name: "Delete item" }).querySelector("i")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit item" }).querySelector("i")).toBeNull();
    expect(screen.getAllByRole("status")).toHaveLength(2);
  });

  it("DataTableShell, Table*, and TableActionsCell preserve table cell semantics", () => {
    const { container } = render(
      <DataTableShell header={<span>Users</span>}>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Name</TableHeaderCell>
              <TableHeaderCell align="end">Actions</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Alice</TableCell>
              <TableActionsCell>
                <IconButton aria-label="Edit Alice">
                  <i className="fa-solid fa-pen" />
                </IconButton>
              </TableActionsCell>
            </TableRow>
          </TableBody>
        </Table>
      </DataTableShell>
    );

    const cells = container.querySelectorAll("td");
    expect(cells).toHaveLength(2);
    expect(cells[1].className).not.toContain("flex");
    expect(cells[1].firstElementChild.className).toContain("inline-flex");
  });

  it("TableSkeleton and DetailSkeleton render structural variants accurately", () => {
    const { container, rerender } = render(
      <div>
        <TableSkeleton rows={3} columns={4} bare hasActions={false} />
        <DetailSkeleton variant="sidebar" />
      </div>
    );

    expect(container.firstElementChild.firstElementChild.className).not.toContain("border-border");
    expect(container.querySelector(".h-24.w-24")).not.toBeNull();

    rerender(
      <div>
        <DetailSkeleton variant="modal" />
        <DetailSkeleton variant="page" />
      </div>
    );
    expect(container.querySelector(".h-9.w-72")).not.toBeNull();
    expect(container.querySelector(".h-16.w-16")).not.toBeNull();
  });

  it("Dialog renders native <dialog>, respects open/loading/footer/close, and prevents resizing", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { rerender } = render(
      <Dialog open={false} onClose={onClose} title="Hidden Dialog">
        <div>Should not mount</div>
      </Dialog>
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(
      <Dialog
        open={true}
        onClose={onClose}
        title="Student Details"
        subtitle="Academic record"
        size="xl"
        fixedHeight
        loading={true}
        loadingVariant="detail"
        footer={<ActionButton>Save</ActionButton>}
      >
        <div>Loaded content</div>
      </Dialog>
    );

    const dialog = screen.getByRole("dialog", { name: "Student Details" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog.firstElementChild.className).toContain("w-[min(68rem,calc(100vw-2rem))]");
    expect(dialog.firstElementChild.className).toContain("h-[min(85dvh,800px)]");
    expect(dialog.firstElementChild.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(dialog.firstElementChild.className).toContain("min-h-0");
    expect(dialog.firstElementChild.children[1].className).toContain("overflow-y-auto");
    expect(dialog.firstElementChild.children[1].className).toContain("overscroll-contain");
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByText("Academic record")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.queryByText("Loaded content")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);

    rerender(
      <Dialog open={false} onClose={onClose} title="Hidden Dialog">
        <div>Should not mount</div>
      </Dialog>
    );
    expect(document.documentElement.style.overflow).toBe("");
    expect(document.body.style.overflow).toBe("");
  });

  it("Dialog reference-counts background scroll lock across nested open dialogs", () => {
    const { rerender } = render(
      <>
        <Dialog open={true} onClose={() => {}} title="Outer Dialog">
          <div>Outer</div>
        </Dialog>
        <Dialog open={true} onClose={() => {}} title="Inner Dialog">
          <div>Inner</div>
        </Dialog>
      </>
    );

    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("hidden");

    rerender(
      <>
        <Dialog open={true} onClose={() => {}} title="Outer Dialog">
          <div>Outer</div>
        </Dialog>
        <Dialog open={false} onClose={() => {}} title="Inner Dialog">
          <div>Inner</div>
        </Dialog>
      </>
    );
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("hidden");

    rerender(
      <>
        <Dialog open={false} onClose={() => {}} title="Outer Dialog">
          <div>Outer</div>
        </Dialog>
        <Dialog open={false} onClose={() => {}} title="Inner Dialog">
          <div>Inner</div>
        </Dialog>
      </>
    );
    expect(document.documentElement.style.overflow).toBe("");
    expect(document.body.style.overflow).toBe("");
  });

  it("DataTable renders flat/grouped rows, sorting, search, pagination, actions cell, and column-matched skeleton", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const onSearchChange = vi.fn();
    const onPageChange = vi.fn();

    const columns = [
      { key: "name", header: "Name", accessor: "name", sortable: true },
      { key: "role", header: "Role", accessor: "role" },
      {
        key: "actions",
        header: "Actions",
        type: "actions",
        skeletonActions: 2,
        render: (row) => (
          <IconButton aria-label={`Edit ${row.name}`}>
            <i className="fa-solid fa-pen" />
          </IconButton>
        ),
      },
    ];

    const { container, rerender } = render(
      <DataTable
        title="Directory"
        columns={columns}
        data={[{ id: 1, name: "Lina", role: "Student" }]}
        search=""
        onSearchChange={onSearchChange}
        sortBy="name"
        sortDirection="asc"
        onSort={onSort}
        pagination={{ currentPage: 1, totalPages: 3, onPageChange }}
      />
    );

    expect(screen.getByText("Directory")).toBeInTheDocument();
    expect(screen.getByText("Lina")).toBeInTheDocument();

    const tds = container.querySelectorAll("td");
    expect(tds).toHaveLength(3);
    expect(tds[2].className).not.toContain("flex");
    expect(tds[2].firstElementChild.className).toContain("inline-flex");

    await user.click(screen.getByRole("button", { name: /Name/i }));
    expect(onSort).toHaveBeenCalledWith("name");

    await user.type(screen.getByPlaceholderText("Search..."), "a");
    expect(onSearchChange).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Next/i }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    rerender(
      <DataTable
        title="Directory"
        columns={columns}
        loading={true}
        skeletonRows={3}
      />
    );
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(container.querySelectorAll("tbody tr.animate-pulse")).toHaveLength(3);

    rerender(
      <DataTable
        title="Grouped"
        columns={columns}
        groups={[
          {
            key: "g1",
            header: "Teacher A",
            rows: [{ id: 10, name: "Sami", role: "Student" }],
          },
        ]}
      />
    );
    expect(screen.getByText("Teacher A")).toBeInTheDocument();
    expect(screen.getByText("Sami")).toBeInTheDocument();
  });

  it("emits predictable data-label attributes on Dialog, DataTable, SelectOption, ActionButton, and IconButton", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div>
        <Dialog open={true} onClose={() => {}} title="Test Modal">
          <div>Body</div>
        </Dialog>
        <DataTable
          title="Students Ledger"
          dataLabel="students-table"
          columns={[{ key: "name", header: "Student", accessor: "name" }]}
          data={[{ id: "r1", name: "Karim" }]}
          search=""
          onSearchChange={() => {}}
        />
        <SelectOption
          dataLabel="group-teacher"
          placeholder="Select teacher..."
          data={[{ id: "t1", label: "Yasmine Mansouri" }]}
          onChange={() => {}}
        />
        <ActionButton>Create</ActionButton>
        <IconButton aria-label="Edit row" />
      </div>
    );

    const dialog = screen.getByRole("dialog", { name: "Test Modal" });
    expect(dialog).toHaveAttribute("data-label", "Test Modal");
    expect(dialog.querySelector('[data-label="dialog-close"]')).not.toBeNull();

    const tableRoot = container.querySelector('[data-label="students-table"]');
    expect(tableRoot).not.toBeNull();
    expect(tableRoot.querySelector('tr[data-row-key="r1"]')).not.toBeNull();
    expect(tableRoot.querySelector('th[data-label="Student"]')).not.toBeNull();
    expect(tableRoot.querySelector('td[data-label="Student"]')).not.toBeNull();
    expect(tableRoot.querySelector('input[data-label="students-table-search"]')).not.toBeNull();

    const trigger = container.querySelector('[data-label="group-teacher-trigger"]');
    expect(trigger).not.toBeNull();
    await user.click(trigger);
    expect(container.querySelector('[data-label="group-teacher-menu"]')).not.toBeNull();
    expect(container.querySelector('[data-label="Yasmine Mansouri"]')).not.toBeNull();

    expect(screen.getByRole("button", { name: "Create" })).toHaveAttribute("data-label", "Create");
    expect(screen.getByRole("button", { name: "Edit row" })).toHaveAttribute("data-label", "Edit row");
  });

  it("renders portal popovers on IconButton and icon ActionButton hover/focus without native title", () => {
    render(
      <div>
        <IconButton aria-label="Edit student" title="Edit student">
          <i className="fa-solid fa-pen" />
        </IconButton>
        <ActionButton size="icon" aria-label="Remove group" title="Remove group">
          <i className="fa-solid fa-trash" />
        </ActionButton>
      </div>
    );

    const iconBtn = screen.getByRole("button", { name: "Edit student" });
    const actionIconBtn = screen.getByRole("button", { name: "Remove group" });

    expect(iconBtn).not.toHaveAttribute("title");
    expect(actionIconBtn).not.toHaveAttribute("title");
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.mouseEnter(iconBtn);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Edit student");
    fireEvent.mouseLeave(iconBtn);
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.focus(actionIconBtn);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Remove group");
    fireEvent.blur(actionIconBtn);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("SessionPriceStepper increments and decrements by individual session price within [min, max]", () => {
    function ControlledStepper() {
      const [val, setVal] = useState(2000);
      return (
        <SessionPriceStepper
          value={val}
          onChange={setVal}
          sessionPrice={1000}
          min={0}
          max={4000}
          ariaLabel="Checkout Paid"
          dataLabel="test-stepper"
          showHint
        />
      );
    }

    render(<ControlledStepper />);

    const input = screen.getByRole("spinbutton", { name: "Checkout Paid" });
    const minusBtn = document.querySelector('[data-label="test-stepper-minus"]');
    const plusBtn = document.querySelector('[data-label="test-stepper-plus"]');

    expect(input.value).toBe("2000");

    fireEvent.click(plusBtn);
    expect(input.value).toBe("3000");

    fireEvent.click(plusBtn);
    expect(input.value).toBe("4000");
    expect(plusBtn).toBeDisabled();

    fireEvent.click(minusBtn);
    expect(input.value).toBe("3000");

    fireEvent.mouseEnter(plusBtn);
    expect(screen.getByRole("tooltip")).toHaveTextContent("1");
    fireEvent.mouseLeave(plusBtn);
  });
});
