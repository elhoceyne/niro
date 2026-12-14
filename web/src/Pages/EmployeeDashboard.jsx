import moment from "moment";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ReactToPrint } from "@/Components/ReactToPrint";
import Calendar from "react-calendar";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { CardGroups } from "@/Management/Groups/CardGroups";
import { Fees } from "@/Management/Users/Users/Fees";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, SectionHeader } from "@/Components/UI/Primitives";
import { useUsersQuery, useUser } from "@/hooks/useUsers.js";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";

function formatPhones(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((p) => (typeof p === "string" ? p : p?.value))
      .filter(Boolean)
      .join(", ");
  }
  return raw || "";
}

export function EmployeeDashboard() {
  const { t } = useTranslation();
  const UserRef = useRef(null);
  const [date, setDate] = useState(() => new Date());
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [group, setGroup] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState("5");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [option, setOption] = useState("");
  const [info, setInfo] = useState("none");
  const [step, setStep] = useState(false);
  const [form, setForm] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const {
    users,
    totalPages,
    isLoading: usersLoading,
    error: usersError,
    reload: reloadUsers,
  } = useUsersQuery({
    page: currentPage,
    sortBy,
    sortDirection,
    perPage,
    search,
    role: "student",
  });

  const {
    user,
    isLoading: userLoading,
    error: userError,
    reload: reloadUser,
  } = useUser(selectedUserId);

  const hide = () => {
    if (selectedUserId) reloadUser();
    reloadUsers();
    setForm(false);
  };

  const hideInfo = () => {
    setStep(false);
    reloadUser();
  };

  const selectStudent = (studentUserId) => {
    setSelectedUserId(studentUserId);
    setGroup(null);
    setAvatarFailed(false);
  };

  const avatarUrl = getFileUrl(user?.profile_picture?.url);
  const receiptTitle = option
    ? `${option.charAt(0).toUpperCase()}${option.slice(1)} Receipt`
    : "Receipt";

  const studentColumns = useMemo(
    () => [
      {
        key: "name",
        header: "Name",
        sortable: true,
        sortKey: "name",
        cellClassName: "font-semibold",
        render: (u) =>
          [u.firstname, u.lastname].filter(Boolean).join(" ") || u.firstname || "—",
      },
      {
        key: "phone_numbers",
        header: "Phone Number",
        mono: true,
        cellClassName: "text-muted",
        render: (u) => formatPhones(u.phone_numbers) || "—",
      },
    ],
    []
  );

  const studentGroupColumns = useMemo(
    () => [
      {
        key: "module",
        header: "Module",
        cellClassName: "font-semibold",
        render: (g) => [g.module, g.name].filter(Boolean).join(" ") || "—",
      },
      {
        key: "teacher",
        header: "Teacher",
        render: (g) => g.teacher?.user?.firstname || "—",
      },
      {
        key: "progress",
        header: "Month / Session",
        mono: true,
        cellClassName: "text-muted",
        render: (g) => `${g.current_month ?? 0} / ${g.current_nb_session ?? 0}`,
      },
      {
        key: "debt",
        header: "Debt",
        align: "end",
        mono: true,
        cellClassName: "font-medium",
        render: (g) => g.pivot?.debt ?? 0,
      },
    ],
    []
  );

  const presenceColumns = useMemo(
    () => [
      {
        key: "group",
        header: "Group",
        cellClassName: "font-semibold",
        render: (g) =>
          [g.module, g.teacher?.user?.firstname].filter(Boolean).join(" ") || "—",
      },
      {
        key: "presences",
        header: "Presence (Month / Session)",
        headerClassName: "w-full",
        nowrap: false,
        render: (g) =>
          g.presences?.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {g.presences.map((item, presIdx) => {
                const status = String(item.pivot?.status || "").toLowerCase();
                const toneCls =
                  status === "present"
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : status === "absent"
                      ? "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-400"
                      : "border-md-outline-variant bg-md-surface-container text-muted";
                return (
                  <div
                    key={item.id ?? presIdx}
                    className={`inline-flex flex-col items-center rounded-2xl border px-2.5 py-1 text-xs leading-tight ${toneCls}`}
                  >
                    <span className="font-mono-num font-semibold">
                      {moment().month((item.month || 1) - 1).format("MMM")} /{" "}
                      {item.session_number}
                    </span>
                    <span className="capitalize opacity-90">
                      {item.pivot?.status || "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <span className="text-xs text-muted">No sessions recorded</span>
          ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t("frontDeskTitle")}
        subtitle={t("frontDeskSub")}
        action={
          <ActionButton type="button" onClick={() => setForm(true)}>
            <i className="fa-solid fa-user-plus" aria-hidden="true" />
            <span>{t("registerStudent")}</span>
          </ActionButton>
        }
      />

      <Dialog
        open={info === "fees"}
        size="md"
        title="Inscription Fee"
        onClose={() => {
          reloadUser();
          setInfo("none");
        }}
      >
        <Fees
          student={user?.student}
          hide={() => {
            reloadUser();
            setInfo("none");
          }}
        />
      </Dialog>

      <Dialog open={form} size="lg" title="Student Form" onClose={hide}>
        <StudentForm action="add" data={user?.student} hide={hide} />
      </Dialog>

      <Dialog
        open={option !== ""}
        size="md"
        title={receiptTitle}
        onClose={() => {
          reloadUser();
          setOption("");
        }}
      >
        <WalletReceipt
          user={user}
          hide={() => {
            reloadUser();
            setOption("");
          }}
          option={option}
        />
      </Dialog>

      <Dialog
        open={Boolean(step)}
        size="xl"
        fixedHeight
        title="Student's Info"
        onClose={hideInfo}
      >
        <InfoStudent
          student={user?.student}
          hide={hideInfo}
          step={step}
          setStep={setStep}
        />
      </Dialog>

      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-6">
          <SafeBoundary
            variant="section"
            title="Unable to render students table"
            onReset={reloadUsers}
          >
            <DataTable
              title={t("navStudents")}
              search={search}
              onSearchChange={(val) => {
                setCurrentPage(1);
                setSearch(val);
              }}
              searchPlaceholder={t("searchPlaceholder")}
              searchId="employee-students-search"
              toolbar={
                <div className="flex items-center gap-2">
                  <label
                    className="text-xs font-medium text-muted"
                    htmlFor="employee-students-per-page"
                  >
                    Rows
                  </label>
                  <select
                    id="employee-students-per-page"
                    className="h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    value={perPage}
                    onChange={(event) => {
                      setCurrentPage(1);
                      setPerPage(event.target.value);
                    }}
                  >
                    <option
                      value={Math.max(1, Number(totalPages) || 1) * (Number(perPage) || 5)}
                    >
                      All
                    </option>
                    <option value="5">5</option>
                    <option value="10">10</option>
                    <option value="20">20</option>
                    <option value="50">50</option>
                  </select>
                </div>
              }
              error={usersError}
              onRetry={reloadUsers}
              loading={usersLoading}
              skeletonRows={5}
              columns={studentColumns}
              data={users ?? []}
              rowKey={(u, idx) => u.id ?? idx}
              getRowTone={(u) => (selectedUserId === u.id ? "selected" : "default")}
              onRowClick={(u) => selectStudent(u.id)}
              sortBy={sortBy}
              sortDirection={sortDirection}
              onSort={(colKey) => {
                setSortBy(colKey);
                setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
              }}
              emptyMessage="No students found."
              pagination={{
                currentPage,
                totalPages: totalPages || 1,
                disabled: usersLoading,
                onPageChange: setCurrentPage,
              }}
            />
          </SafeBoundary>

          <CardGroups minimal={true} />

          <div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-foreground">
                Calendar
              </h3>
              <span className="font-mono-num text-xs text-muted">
                {moment(date).format("ddd, MMM D, YYYY")}
              </span>
            </div>
            <SafeBoundary variant="section" title="Calendar unavailable">
              <div className="niro-calendar">
                <Calendar onChange={(newValue) => setDate(newValue)} value={date} />
              </div>
            </SafeBoundary>
          </div>
        </div>

        <div className="min-w-0 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-6">
          <SafeBoundary
            variant="section"
            title="Student details unavailable"
            fallback={<DetailSkeleton variant="sidebar" />}
            resetKeys={[selectedUserId]}
          >
            {!selectedUserId ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center gap-3 text-center text-muted">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-md-on-primary-container">
                  <i className="fa-solid fa-user-graduate text-lg" aria-hidden="true" />
                </div>
                <p className="max-w-xs text-xs font-medium">
                  Select a student from the directory to manage wallet, groups, checkouts, and presences.
                </p>
              </div>
            ) : userLoading && !user?.id ? (
              <DetailSkeleton variant="sidebar" />
            ) : userError ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FormErrorBanner message={userError} className="flex-1" />
                <ActionButton variant="secondary" size="sm" onClick={reloadUser}>
                  Retry
                </ActionButton>
              </div>
            ) : user?.id ? (
              <div ref={UserRef} className="print-surface space-y-5">
                <div
                  className={`flex flex-wrap items-center justify-between gap-4 ${
                    (user.wallet?.balance ?? 0) >= 0
                      ? "border-b border-md-outline-variant pb-5"
                      : "rounded-[20px] border border-danger/30 bg-danger/10 p-4"
                  }`}
                >
                  <div>
                    <h6 className="text-xs font-medium text-muted">
                      Student Wallet Balance
                    </h6>
                    <p className="font-mono-num mt-1 text-xl font-bold text-foreground">
                      {user.wallet?.balance ?? 0}.00 DA
                    </p>
                  </div>
                  <div className="no-print flex flex-wrap gap-2">
                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={(event) => {
                        event.preventDefault();
                        setOption("deposit");
                      }}
                    >
                      <i
                        className="fa-solid fa-arrow-down text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>Deposit</span>
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={(event) => {
                        event.preventDefault();
                        setOption("withdraw");
                      }}
                    >
                      <i
                        className="fa-solid fa-arrow-up text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>Withdraw</span>
                    </ActionButton>
                  </div>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex flex-row items-center gap-4">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-md-outline-variant bg-md-surface-container">
                      {avatarUrl && !avatarFailed ? (
                        <img
                          className="h-full w-full object-cover"
                          src={avatarUrl}
                          alt={user.firstname || "Student"}
                          onError={() => setAvatarFailed(true)}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          <i className="fa-solid fa-user text-xl" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-muted">
                      <div className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                        <h6 className="font-display text-base font-semibold">
                          {[user.firstname, user.lastname].filter(Boolean).join(" ") ||
                            user.firstname}
                        </h6>
                        <div className="no-print flex items-center gap-1.5">
                          <ReactToPrint
                            trigger={() => (
                              <IconButton
                                tone="neutral"
                                size="sm"
                                title="Print student summary"
                                aria-label="Print student summary"
                              >
                                <i className="fa-solid fa-print text-xs" aria-hidden="true" />
                              </IconButton>
                            )}
                            onAfterPrint={() =>
                              notifySuccess("Printing completed successfully")
                            }
                            content={() => UserRef}
                          />
                          {!user.student?.fee_inscription?.paid ? (
                            <IconButton
                              tone="danger"
                              size="sm"
                              title="Pay the inscription fee"
                              aria-label="Pay the inscription fee"
                              onClick={(event) => {
                                event.stopPropagation();
                                setInfo("fees");
                              }}
                            >
                              <i
                                className="fa-solid fa-dollar-sign text-xs"
                                aria-hidden="true"
                              />
                            </IconButton>
                          ) : (
                            <span
                              title="Inscription fee is paid"
                              aria-label="Inscription fee is paid"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            >
                              <i className="fa-solid fa-check text-xs" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                      </div>
                      {user.email ? <p>{user.email}</p> : null}
                      {formatPhones(user.phone_numbers) ? (
                        <p className="font-mono-num">{formatPhones(user.phone_numbers)}</p>
                      ) : null}
                      {user.role === "student" ? (
                        <p className="font-medium text-foreground">
                          {[
                            user.student?.level?.year,
                            user.student?.level?.education,
                            user.student?.level?.specialty,
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="border-t border-md-outline-variant pt-4">
                  <DataTable
                    bare
                    compact
                    title="Groups"
                    subtitle={
                      group
                        ? `Filtering checkouts by ${group.module}. Click again to show all.`
                        : "Click a group row to filter checkouts."
                    }
                    headerActions={
                      <ActionButton
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => setStep("register")}
                        className="no-print"
                      >
                        <i className="fa-solid fa-plus" aria-hidden="true" />
                        <span>Register Group</span>
                      </ActionButton>
                    }
                    columns={studentGroupColumns}
                    data={user?.student?.groups ?? []}
                    rowKey={(g, idx) => g.id ?? idx}
                    getRowTone={(g) => (group?.id === g.id ? "selected" : "default")}
                    getRowClassName={(g) =>
                      g.pivot?.status === "active" ? "" : "opacity-75"
                    }
                    onRowClick={(g) =>
                      setGroup((prev) => (prev?.id === g.id ? null : g))
                    }
                    emptyMessage="No groups enrolled."
                  />
                </div>

                <div className="space-y-2 border-t border-md-outline-variant pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h6 className="font-display text-sm font-semibold text-foreground">
                      Checkouts
                    </h6>
                    {group ? (
                      <ActionButton
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setGroup(null)}
                        className="no-print"
                      >
                        <i className="fa-solid fa-xmark" aria-hidden="true" />
                        <span>Clear group filter ({group.module})</span>
                      </ActionButton>
                    ) : null}
                  </div>
                  <SafeBoundary
                    variant="section"
                    title="Checkouts unavailable"
                    resetKeys={[user?.student?.id, group?.id]}
                  >
                    <Checkouts
                      student={user.student}
                      groupId={group?.id}
                      getUser={reloadUser}
                    />
                  </SafeBoundary>
                </div>

                <div className="border-t border-md-outline-variant pt-4">
                  <DataTable
                    bare
                    compact
                    title="Presences"
                    columns={presenceColumns}
                    data={user?.student?.groups ?? []}
                    rowKey={(g, idx) => g.id ?? idx}
                    emptyMessage="No presence records."
                  />
                </div>
              </div>
            ) : null}
          </SafeBoundary>
        </div>
      </div>
    </div>
  );
}
