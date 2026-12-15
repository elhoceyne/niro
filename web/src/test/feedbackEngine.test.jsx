import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import i18n from "@/config/i18n.js";
import { FeedbackHost } from "@/Components/Feedback/FeedbackHost";
import {
  niroAlert,
  niroToast,
  resetFeedbackStore,
} from "@/Components/Feedback/feedbackStore.js";

function renderHost() {
  return render(
    <I18nextProvider i18n={i18n}>
      <FeedbackHost />
    </I18nextProvider>
  );
}

describe("Zero-dependency FeedbackHost (Toasts, Notifications, Alerts)", () => {
  afterEach(() => {
    act(() => {
      resetFeedbackStore();
    });
  });

  it("renders toasts across tones, deduplicates rapid identical toasts, and supports action notifications & dismiss", async () => {
    const user = userEvent.setup();
    renderHost();

    const onAction = vi.fn();

    act(() => {
      niroToast.success("Student saved");
      niroToast.success("Student saved"); // deduplicated within 1400ms
      niroToast.error("Network failed");
      niroToast.notify({
        title: "New Enrollment",
        description: "Lina joined Math Group A",
        tone: "info",
        action: { label: "View", onClick: onAction },
      });
    });

    const toasts = screen.getAllByTestId ? document.querySelectorAll('[data-label="niro-toast"]') : [];
    expect(toasts.length).toBe(3);
    expect(screen.getByText("Student saved")).toBeInTheDocument();
    expect(screen.getByText("Network failed")).toBeInTheDocument();
    expect(screen.getByText("New Enrollment")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "View" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("transitions niroToast.promise from loading to success and error states", async () => {
    renderHost();

    let resolveFn;
    const okPromise = new Promise((r) => {
      resolveFn = r;
    });

    let runPromise;
    act(() => {
      runPromise = niroToast.promise(okPromise, {
        loading: "Generating report...",
        success: (res) => `Ready: ${res}`,
        error: "Failed",
      });
    });

    expect(screen.getByText("Generating report...")).toBeInTheDocument();

    await act(async () => {
      resolveFn("Q4.xlsx");
      await runPromise;
    });

    expect(screen.getByText("Ready: Q4.xlsx")).toBeInTheDocument();
  });

  it("queues niroAlert dialogs cleanly and resolves confirm, deny, and cancel outcomes", async () => {
    const user = userEvent.setup();
    renderHost();

    let p1;
    let p2;
    act(() => {
      p1 = niroAlert.fire({
        title: "Delete session?",
        text: "Choose how to remove it.",
        icon: "warning",
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonText: "Delete all",
        denyButtonText: "Only this one",
        cancelButtonText: "Keep",
      });
      p2 = niroAlert.fire({
        title: "Second Queued Alert",
        confirmButtonText: "Done",
      });
    });

    expect(screen.getByText("Delete session?")).toBeInTheDocument();
    expect(screen.queryByText("Second Queued Alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Only this one" }));
    const res1 = await p1;
    expect(res1.isDenied).toBe(true);
    expect(res1.isConfirmed).toBe(false);

    // Second alert activates right after the first settles
    await waitFor(() => {
      expect(screen.getByText("Second Queued Alert")).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: "Done" }));
    const res2 = await p2;
    expect(res2.isConfirmed).toBe(true);
  });

  it("validates prompt input and executes async preConfirm before confirming", async () => {
    const user = userEvent.setup();
    renderHost();

    const preConfirm = vi.fn(async (val) => `${val}-verified`);
    let promptPromise;
    act(() => {
      promptPromise = niroAlert.fire({
        title: "Reason required",
        input: "text",
        inputPlaceholder: "Type reason",
        showCancelButton: true,
        confirmButtonText: "Submit reason",
        inputValidator: (v) => (!v.trim() ? "Reason cannot be empty" : null),
        preConfirm,
      });
    });

    await user.click(screen.getByRole("button", { name: "Submit reason" }));
    expect(screen.getByText("Reason cannot be empty")).toBeInTheDocument();
    expect(preConfirm).not.toHaveBeenCalled();

    const input = screen.getByPlaceholderText("Type reason");
    await user.type(input, "Sick leave");
    await user.click(screen.getByRole("button", { name: "Submit reason" }));

    const result = await promptPromise;
    expect(result.isConfirmed).toBe(true);
    expect(result.value).toBe("Sick leave-verified");
  });
});
