import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router-dom";
import { Provider as JotaiProvider, createStore } from "jotai";
import { I18nextProvider } from "react-i18next";
import i18n from "@/config/i18n.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms.jsx";

const mockAuthState = vi.hoisted(() => ({
  loginHook: {
    action: vi.fn(),
    isPending: false,
    error: null,
    fieldErrors: {},
  },
  registerHook: {
    action: vi.fn(),
    isPending: false,
    error: null,
    fieldErrors: {},
  },
  googleHook: {
    signInWithGoogle: vi.fn(),
    isPending: false,
    error: null,
  },
  levelsHook: {
    levels: [{ id: "lvl-1", education: "High School", year: 3, specialty: "Sciences" }],
    lastPage: 1,
  },
  bootstrapHook: {
    user: { id: "u-1", role: "student", firstname: "Lina", lastname: "Bouzid" },
    unreadNotifications: [],
  },
}));

vi.mock("@/hooks/useAuth.js", () => ({
  useLogin: () => mockAuthState.loginHook,
  useRegister: () => mockAuthState.registerHook,
  useGoogleLogin: () => mockAuthState.googleHook,
  useVerifyTokenGuard: () => {},
  useLevels: () => mockAuthState.levelsHook,
  useBootstrap: () => mockAuthState.bootstrapHook,
}));

vi.mock("@/hooks/useSchools.js", () => ({
  useSchools: () => ({
    schools: [{ id: "sch-1", name: "Niro Flagship Complex", slug: "niro-complex", departments: [] }],
    isLoading: false,
    error: null,
    reload: vi.fn(),
  }),
  useSwitchSchool: () => ({
    switchSchool: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("@/Components/Navbars/Navbar", () => ({
  Navbar: () => <div data-testid="mock-navbar">Navbar</div>,
}));

vi.mock("@/Components/Footers/FooterSmall", () => ({
  FooterSmall: () => <footer data-testid="mock-footer">Footer</footer>,
}));

vi.mock("@/Components/Footers/FooterSmallDark", () => ({
  FooterSmallDark: () => <footer data-testid="mock-footer-dark">FooterDark</footer>,
}));

import { Login } from "@/Auth/Login";
import { Register } from "@/Auth/Register";
import { Sidebar } from "@/Components/Navbars/Sidebar";
import { DashboardLayout } from "@/Layouts/DashboardLayout";

function renderWithProviders(ui, { user = {}, initialEntries = ["/"] } = {}) {
  const store = createStore();
  store.set(userAtom, user);
  return render(
    <JotaiProvider store={store}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </I18nextProvider>
    </JotaiProvider>
  );
}

describe("Auth forms, Sidebar RBAC, and DashboardLayout shell", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockAuthState.loginHook = {
      action: vi.fn(),
      isPending: false,
      error: null,
      fieldErrors: {},
    };
    mockAuthState.registerHook = {
      action: vi.fn(),
      isPending: false,
      error: null,
      fieldErrors: {},
    };
    mockAuthState.googleHook = {
      signInWithGoogle: vi.fn(),
      isPending: false,
      error: null,
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("Login validates required fields, clears field errors on typing, displays 401 server errors, and isolates submit loading", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(<Login />, { initialEntries: ["/login"] });

    // Empty submit triggers client validation
    await user.click(screen.getByRole("button", { name: i18n.t("login") }));
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Email is required", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(mockAuthState.loginHook.action).not.toHaveBeenCalled();

    // Typing clears email error while password error remains
    await user.type(screen.getByLabelText(i18n.t("authEmailLabel")), "admin@admin.com");
    expect(screen.queryByText("Email is required", { selector: "p" })).toBeNull();
    expect(screen.getByText("Password is required")).toBeInTheDocument();

    // Typing password clears password error
    await user.type(screen.getByLabelText(i18n.t("authPasswordLabel")), "secret123");
    expect(screen.queryByText("Password is required")).toBeNull();

    // Server 401 error banner renders cleanly
    mockAuthState.loginHook = {
      action: vi.fn(),
      isPending: false,
      error: "Invalid credentials",
      fieldErrors: {},
    };
    rerender(
      <JotaiProvider>
        <I18nextProvider i18n={i18n}>
          <MemoryRouter initialEntries={["/login"]}>
            <Login />
          </MemoryRouter>
        </I18nextProvider>
      </JotaiProvider>
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid credentials");

    // Independent submit loading state (Google button does not show Connecting...)
    mockAuthState.loginHook = {
      action: vi.fn(),
      isPending: true,
      error: null,
      fieldErrors: {},
    };
    rerender(
      <JotaiProvider>
        <I18nextProvider i18n={i18n}>
          <MemoryRouter initialEntries={["/login"]}>
            <Login />
          </MemoryRouter>
        </I18nextProvider>
      </JotaiProvider>
    );

    const submitBtn = screen.getByRole("button", { name: new RegExp(i18n.t("authSigningIn"), "i") });
    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveAttribute("aria-busy", "true");

    const googleBtn = screen.getByRole("button", { name: /Continue with Google/i });
    expect(googleBtn).toBeDisabled();
    expect(googleBtn).not.toHaveAttribute("aria-busy");
  });

  it("Register validates Step 1, transitions to Step 2, and enforces password confirmation match", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />, { initialEntries: ["/register"] });

    // Empty Step 1 blocks transition
    await user.click(screen.getByRole("button", { name: /Continue to credentials/i }));
    expect(screen.getByText("Select your academic level")).toBeInTheDocument();
    expect(screen.queryByLabelText("Email address")).toBeNull();

    // Select Supervisor role (no level_id needed) and fill valid Step 1 fields
    await user.selectOptions(screen.getByLabelText("Sign up as"), "supervisor");
    await user.type(screen.getByLabelText("First name"), "Mourad");
    await user.type(screen.getByLabelText("Family name"), "Bouzid");
    await user.type(screen.getByLabelText("Phone number"), "0550112233");
    await user.type(screen.getByLabelText("Date of birth"), "1982-04-12");
    await user.type(screen.getByLabelText("Place of birth"), "Algiers");

    await user.click(screen.getByRole("button", { name: /Continue to credentials/i }));

    // Transitioned to Step 2
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();

    // Password mismatch shows error
    await user.type(screen.getByLabelText("Email address"), "mourad@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.type(screen.getByLabelText("Confirm password"), "mismatch999");

    await user.click(screen.getByRole("button", { name: i18n.t("register") }));
    expect(screen.getByText("Passwords do not match", { selector: "p" })).toBeInTheDocument();
    expect(mockAuthState.registerHook.action).not.toHaveBeenCalled();

    // Matching passwords submits action
    await user.clear(screen.getByLabelText("Confirm password"));
    await user.type(screen.getByLabelText("Confirm password"), "secret123");
    await user.click(screen.getByRole("button", { name: i18n.t("register") }));
    expect(mockAuthState.registerHook.action).toHaveBeenCalledTimes(1);
  });

  it("Sidebar renders role-based navigation links, pure-SVG logo, and BrandKitModal trigger", async () => {
    const user = userEvent.setup();

    // 1. Coordinator employee with partial permissions
    const { container, rerender } = renderWithProviders(
      <Sidebar sidebar="hidden" setSidebar={vi.fn()} />,
      {
        user: {
          role: "employee",
          permissions: [
            { name: "user-management" },
            { name: "students" },
            { name: "department-management" },
            { name: "groups" },
          ],
        },
      }
    );

    expect(screen.getByRole("link", { name: i18n.t("navStudents") })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: i18n.t("navGroups") })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: i18n.t("navFinancials") })).toBeNull();
    expect(screen.queryByRole("link", { name: i18n.t("navFinancialStats") })).toBeNull();

    // Pure-SVG Niro logo inside sidebar brand link
    const brandLink = screen.getByRole("link", { name: "Niro Home" });
    expect(brandLink.querySelector("svg")).not.toBeNull();
    expect(brandLink.querySelector("svg text")).toBeNull();

    // BrandKitModal button opens dialog
    await user.click(screen.getByRole("button", { name: i18n.t("brandKitShort") }));
    const brandDialog = screen.getByRole("dialog");
    expect(brandDialog).toBeInTheDocument();
    await user.click(within(brandDialog).getByRole("button", { name: i18n.t("close") }));
    expect(screen.queryByRole("dialog")).toBeNull();

    // 2. Student sees only non-admin links
    const studentStore = createStore();
    studentStore.set(userAtom, { role: "student", permissions: [] });
    rerender(
      <JotaiProvider store={studentStore}>
        <I18nextProvider i18n={i18n}>
          <MemoryRouter>
            <Sidebar sidebar="hidden" setSidebar={vi.fn()} />
          </MemoryRouter>
        </I18nextProvider>
      </JotaiProvider>
    );

    expect(container.querySelector('a[href="/saas/schools"]')).toBeNull();
    expect(container.querySelector('a[href="/students"]')).toBeNull();
    expect(container.querySelector('a[href="/inbox"]')).not.toBeNull();
    expect(container.querySelector('a[href="/profile"]')).not.toBeNull();
  });

  it("DashboardLayout redirects unauthenticated users to /login and renders layout when authenticated", () => {
    const router = createMemoryRouter(
      [
        {
          path: "/dashboard",
          element: (
            <DashboardLayout>
              <div data-testid="protected-content">Dashboard Body</div>
            </DashboardLayout>
          ),
        },
        {
          path: "/login",
          element: <div data-testid="login-redirect-page">Login Page</div>,
        },
      ],
      { initialEntries: ["/dashboard"] }
    );

    const store = createStore();
    store.set(userAtom, { role: "student" });

    render(
      <JotaiProvider store={store}>
        <I18nextProvider i18n={i18n}>
          <RouterProvider router={router} />
        </I18nextProvider>
      </JotaiProvider>
    );

    // No token -> redirected to /login
    expect(screen.getByTestId("login-redirect-page")).toBeInTheDocument();
    expect(screen.queryByTestId("protected-content")).toBeNull();
  });

  it("DashboardLayout renders Sidebar, Navbar, and protected content when token exists", () => {
    window.localStorage.setItem("token", "valid-test-token");
    window.localStorage.setItem("role", "student");

    const router = createMemoryRouter(
      [
        {
          path: "/dashboard",
          element: (
            <DashboardLayout header={null}>
              <div data-testid="protected-content">Dashboard Body</div>
            </DashboardLayout>
          ),
        },
        {
          path: "/login",
          element: <div data-testid="login-redirect-page">Login Page</div>,
        },
      ],
      { initialEntries: ["/dashboard"] }
    );

    const store = createStore();
    store.set(userAtom, { id: "u-1", role: "student", permissions: [] });

    render(
      <JotaiProvider store={store}>
        <I18nextProvider i18n={i18n}>
          <RouterProvider router={router} />
        </I18nextProvider>
      </JotaiProvider>
    );

    expect(screen.getByTestId("protected-content")).toBeInTheDocument();
    expect(screen.getByLabelText("Sidebar navigation")).toBeInTheDocument();
    expect(screen.getByTestId("mock-navbar")).toBeInTheDocument();
  });
});
