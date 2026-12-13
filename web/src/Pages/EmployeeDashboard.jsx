import moment from "moment";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ReactToPrint } from "@/Components/ReactToPrint";
import Calendar from "react-calendar";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { CardGroups } from "@/Management/Groups/CardGroups";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { Fees } from "@/Management/Users/Users/Fees";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import {
  ActionButton,
  CalendarSkeleton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { SectionHeader } from "@/Components/UI/Primitives";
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

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t("frontDeskTitle")}
        subtitle={t("frontDeskSub")}
        action={
          <ActionButton type="button" onClick={() => setForm(true)}>
            {t("registerStudent")}
          </ActionButton>
        }
      />

      {info === "fees" ? (
        <FormModal
          hide={() => {
            reloadUser();
            setInfo("none");
          }}
          title="Inscription Fee"
        >
          <Fees
            student={user?.student}
            hide={() => {
              reloadUser();
              setInfo("none");
            }}
          />
        </FormModal>
      ) : null}

      {form ? (
        <FormModal hide={hide} title="Student Form">
          <StudentForm action="add" data={user?.student} hide={hide} />
        </FormModal>
      ) : null}

      {option !== "" ? (
        <FormModal
          hide={() => {
            reloadUser();
            setOption("");
          }}
          title={`${option} Receipt`}
        >
          <WalletReceipt
            user={user}
            hide={() => {
              reloadUser();
              setOption("");
            }}
            option={option}
          />
        </FormModal>
      ) : null}

      {step ? (
        <FormModal hide={hideInfo} title="Student's Info">
          <InfoStudent
            student={user?.student}
            hide={hideInfo}
            step={step}
            setStep={setStep}
          />
        </FormModal>
      ) : null}

      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-4">
              <SafeBoundary
                variant="section"
                title="Calendar unavailable"
                fallback={<CalendarSkeleton />}
              >
                <div className="niro-calendar">
                  <Calendar onChange={(newValue) => setDate(newValue)} value={date} />
                </div>
              </SafeBoundary>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4">
              <SafeBoundary
                variant="section"
                title="Groups unavailable"
                fallback={<TableSkeleton rows={4} columns={3} />}
              >
                <CardGroups minimal={true} />
              </SafeBoundary>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
              <h6 className="text-sm font-semibold text-foreground">{t("navStudents")}</h6>
              <ActionButton type="button" onClick={() => setForm(true)}>
                {t("registerStudent")}
              </ActionButton>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border bg-canvas/40 px-5 py-3">
              <div className="flex flex-col gap-1">
                <label
                  className="text-[11px] font-medium text-muted"
                  htmlFor="employee-students-per-page"
                >
                  Rows
                </label>
                <select
                  id="employee-students-per-page"
                  className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  value={perPage}
                  onChange={(event) => {
                    setCurrentPage(1);
                    setPerPage(event.target.value);
                  }}
                >
                  <option value={Math.max(1, Number(totalPages) || 1) * (Number(perPage) || 5)}>
                    All
                  </option>
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                </select>
              </div>

              <div className="flex flex-1 flex-col gap-1 sm:max-w-xs">
                <label
                  className="text-[11px] font-medium text-muted"
                  htmlFor="employee-students-search"
                >
                  Search
                </label>
                <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5">
                  <input
                    id="employee-students-search"
                    className="w-full bg-transparent text-xs text-foreground placeholder:text-placeholder focus:outline-none"
                    type="text"
                    placeholder={t("searchPlaceholder")}
                    value={search}
                    onChange={(event) => {
                      setCurrentPage(1);
                      setSearch(event.target.value);
                    }}
                  />
                  <i className="fa-solid fa-search text-xs text-muted" />
                </div>
              </div>
            </div>

            {usersError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <FormErrorBanner message={usersError} className="flex-1" />
                <ActionButton variant="secondary" onClick={reloadUsers}>
                  Retry
                </ActionButton>
              </div>
            ) : null}

            <SafeBoundary
              variant="section"
              title="Unable to render students table"
              fallback={<TableSkeleton rows={5} columns={2} />}
            >
              {usersLoading ? (
                <div className="p-4">
                  <TableSkeleton rows={5} columns={2} />
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full border-collapse text-start text-xs">
                    <thead className="border-b border-border bg-canvas/60 text-muted whitespace-nowrap">
                      <tr>
                        <th className="px-5 py-2.5 font-medium">
                          <button
                            type="button"
                            className="me-1.5 inline-flex items-center text-muted hover:text-foreground"
                            onClick={(event) => {
                              event.preventDefault();
                              setSortBy("name");
                              setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
                            }}
                            aria-label="Sort by name"
                          >
                            <i className="fa-solid fa-filter" />
                          </button>
                          Name
                        </th>
                        <th className="px-5 py-2.5 font-medium">Phone Number</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {users?.length ? (
                        users.map((u, idx) => {
                          const isSelected = selectedUserId === u.id;
                          return (
                            <tr
                              onClick={() => selectStudent(u.id)}
                              key={u.id ?? idx}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-primary/10 text-foreground"
                                  : "bg-surface hover:bg-surface-elevated/50"
                              }`}
                            >
                              <th className="whitespace-nowrap px-5 py-3 text-start font-semibold text-foreground">
                                {u.firstname}
                              </th>
                              <td className="font-mono-num whitespace-nowrap px-5 py-3 text-start text-muted">
                                {formatPhones(u.phone_numbers) || "—"}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={2} className="px-5 py-6 text-center text-muted">
                            No students found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </SafeBoundary>

            <div className="flex flex-row justify-center gap-3 border-t border-border p-3">
              <ActionButton
                variant="secondary"
                disabled={currentPage <= 1 || usersLoading}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <i className="fa-solid fa-backward rtl:rotate-180" />
                <span>Previous</span>
              </ActionButton>
              <ActionButton
                variant="secondary"
                disabled={currentPage >= (totalPages || 1) || usersLoading}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                <span>Next</span>
                <i className="fa-solid fa-forward rtl:rotate-180" />
              </ActionButton>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 lg:col-span-6">
          <SafeBoundary
            variant="section"
            title="Student details unavailable"
            fallback={<DetailSkeleton />}
            resetKeys={[selectedUserId]}
          >
            {!selectedUserId ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center gap-2 text-center text-muted">
                <i className="fa-solid fa-user-graduate text-2xl opacity-50" />
                <p className="max-w-xs text-xs font-medium">
                  Select a student from the directory to manage wallet, groups, checkouts, and presences.
                </p>
              </div>
            ) : userLoading && !user?.id ? (
              <DetailSkeleton />
            ) : userError ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FormErrorBanner message={userError} className="flex-1" />
                <ActionButton variant="secondary" onClick={reloadUser}>
                  Retry
                </ActionButton>
              </div>
            ) : user?.id ? (
              <div ref={UserRef} className="print-surface space-y-5">
                <div
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 ${
                    (user.wallet?.balance ?? 0) >= 0
                      ? "border-border bg-canvas/50"
                      : "border-danger/30 bg-danger/10"
                  }`}
                >
                  <div>
                    <h6 className="text-xs font-medium text-muted">Student Wallet Balance</h6>
                    <p className="font-mono-num mt-1 text-xl font-bold text-foreground">
                      {user.wallet?.balance ?? 0}.00 DA
                    </p>
                  </div>
                  <div className="no-print flex flex-wrap gap-2">
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={(event) => {
                        event.preventDefault();
                        setOption("deposit");
                      }}
                      className="capitalize"
                    >
                      deposit
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={(event) => {
                        event.preventDefault();
                        setOption("withdraw");
                      }}
                      className="capitalize"
                    >
                      withdraw
                    </ActionButton>
                  </div>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex flex-row items-center gap-4">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-elevated">
                      {avatarUrl && !avatarFailed ? (
                        <img
                          className="h-full w-full object-cover"
                          src={avatarUrl}
                          alt={user.firstname || "Student"}
                          onError={() => setAvatarFailed(true)}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          <i className="fa-solid fa-user text-xl" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-muted">
                      <div className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                        <h6 className="text-base font-semibold capitalize">
                          {user.firstname}
                        </h6>
                        <div className="no-print flex items-center gap-1.5">
                          <ReactToPrint
                            trigger={() => (
                              <button
                                type="button"
                                aria-label="Print student summary"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-canvas text-foreground transition-colors hover:bg-surface-elevated"
                              >
                                <i className="fa-solid fa-print text-xs" />
                              </button>
                            )}
                            onAfterPrint={() => notifySuccess("Printing completed successfully")}
                            content={() => UserRef}
                          />
                          {!user.student?.fee_inscription?.paid ? (
                            <button
                              type="button"
                              title="Pay the inscription fee"
                              aria-label="Pay the inscription fee"
                              onClick={(event) => {
                                event.stopPropagation();
                                setInfo("fees");
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-danger/30 bg-danger/10 text-danger transition hover:bg-danger/20"
                            >
                              <i className="fa-solid fa-dollar text-xs" />
                            </button>
                          ) : (
                            <div
                              title="Inscription fee is paid"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-success/30 bg-success/10 text-success"
                            >
                              <i className="fa-solid fa-check text-xs" />
                            </div>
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

                <div className="space-y-2">
                  <div className="flex flex-row items-center justify-between gap-2">
                    <h6 className="text-xs font-semibold text-foreground">Groups</h6>
                    <ActionButton
                      type="button"
                      onClick={() => setStep("register")}
                      className="no-print"
                    >
                      Register Group
                    </ActionButton>
                  </div>

                  <div className="w-full overflow-x-auto rounded-lg border border-border">
                    <table className="w-full border-collapse text-xs">
                      <thead className="border-b border-border bg-canvas/60 text-muted whitespace-nowrap">
                        <tr>
                          <th className="px-3 py-2 text-start font-medium">Module</th>
                          <th className="px-3 py-2 text-start font-medium">Teacher</th>
                          <th className="px-3 py-2 text-start font-medium">Month / Session</th>
                          <th className="px-3 py-2 text-end font-medium">Debt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {user?.student?.groups?.length ? (
                          user.student.groups.map((g, idx) => (
                            <tr
                              onClick={() => setGroup(g)}
                              key={g.id ?? idx}
                              className={`cursor-pointer transition-colors ${
                                g.pivot?.status === "active"
                                  ? "bg-surface hover:bg-surface-elevated/50"
                                  : "bg-surface-elevated/40 hover:bg-surface-elevated"
                              }`}
                            >
                              <th className="whitespace-nowrap px-3 py-2.5 text-start font-semibold text-foreground">
                                {g.module}
                              </th>
                              <td className="whitespace-nowrap px-3 py-2.5 text-start text-foreground">
                                {g.teacher?.user?.firstname || "—"}
                              </td>
                              <td className="font-mono-num whitespace-nowrap px-3 py-2.5 text-start text-muted">
                                {g.current_month} / {g.current_nb_session}
                              </td>
                              <td className="font-mono-num whitespace-nowrap px-3 py-2.5 text-end font-medium text-foreground">
                                {g.pivot?.debt ?? 0}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="px-3 py-4 text-center text-muted">
                              No groups enrolled.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-2">
                  <h6 className="text-xs font-semibold text-foreground">Checkouts</h6>
                  <SafeBoundary
                    variant="section"
                    title="Checkouts unavailable"
                    fallback={<TableSkeleton rows={3} columns={4} />}
                    resetKeys={[user?.student?.id, group?.id]}
                  >
                    <Checkouts student={user.student} groupId={group?.id} />
                  </SafeBoundary>
                </div>

                <div className="space-y-2">
                  <h6 className="text-xs font-semibold text-foreground">Presences</h6>
                  <div className="w-full overflow-x-auto rounded-lg border border-border">
                    <table className="w-full border-collapse text-xs">
                      <thead className="border-b border-border bg-canvas/60 text-muted whitespace-nowrap">
                        <tr>
                          <th className="px-3 py-2 text-start font-medium">Group</th>
                          <th className="w-full px-3 py-2 text-start font-medium">
                            Presence (Month / Session)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {user?.student?.groups?.map((g, idx) => (
                          <tr key={g.id ?? idx} className="bg-surface">
                            <th className="whitespace-nowrap px-3 py-2 text-start font-semibold text-foreground">
                              {g.module} {g.teacher?.user?.firstname}
                            </th>
                            <td className="p-0 text-start align-middle">
                              <div className="flex whitespace-nowrap">
                                {g.presences?.map((item, presIdx) => (
                                  <div
                                    key={item.id ?? presIdx}
                                    className="flex h-full flex-col items-center border-x border-border px-2.5 py-2 text-[11px]"
                                  >
                                    <span className="font-mono-num font-semibold text-foreground">
                                      {moment().month((item.month || 1) - 1).format("MMM")} /{" "}
                                      {item.session_number}
                                    </span>
                                    <span className="text-muted">{item.pivot?.status}</span>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : null}
          </SafeBoundary>
        </div>
      </div>
    </div>
  );
}
