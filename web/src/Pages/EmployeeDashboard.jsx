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
import {
  formatCurrency,
  translateMonth,
  translateStatus,
} from "@/utils/i18nDynamic.js";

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
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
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
  const receiptTitle =
    option === "deposit"
      ? t("depositReceipt")
      : option === "withdraw"
        ? t("withdrawReceipt")
        : t("receipt");

  const studentColumns = useMemo(
    () => [
      {
        key: "name",
        header: t("colName"),
        sortable: true,
        sortKey: "name",
        cellClassName: "font-semibold",
        render: (u) =>
          [u.firstname, u.lastname].filter(Boolean).join(" ") || u.firstname || "—",
      },
      {
        key: "phone_numbers",
        header: t("colPhone"),
        mono: true,
        cellClassName: "text-muted",
        render: (u) => formatPhones(u.phone_numbers) || "—",
      },
    ],
    [t]
  );

  const studentGroupColumns = useMemo(
    () => [
      {
        key: "module",
        header: t("moduleCol"),
        cellClassName: "font-semibold",
        render: (g) => [g.module, g.name].filter(Boolean).join(" ") || "—",
      },
      {
        key: "teacher",
        header: t("roleTeacher"),
        render: (g) => g.teacher?.user?.firstname || "—",
      },
      {
        key: "progress",
        header: t("monthSessionCol"),
        mono: true,
        cellClassName: "text-muted",
        render: (g) => `${g.current_month ?? 0} / ${g.current_nb_session ?? 0}`,
      },
      {
        key: "debt",
        header: t("debtCol"),
        align: "end",
        mono: true,
        cellClassName: "font-medium",
        render: (g) => g.pivot?.debt ?? 0,
      },
    ],
    [t]
  );

  const presenceColumns = useMemo(
    () => [
      {
        key: "group",
        header: t("groupCol"),
        cellClassName: "font-semibold",
        render: (g) =>
          [g.module, g.teacher?.user?.firstname].filter(Boolean).join(" ") || "—",
      },
      {
        key: "presences",
        header: t("presenceMonthSessionCol"),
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
                      {translateMonth(item.month || 1)} / {item.session_number}
                    </span>
                    <span className="capitalize opacity-90">
                      {item.pivot?.status ? translateStatus(item.pivot.status) : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <span className="text-xs text-muted">{t("noSessionsRecorded")}</span>
          ),
      },
    ],
    [t]
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t("frontDeskTitle")}
        subtitle={t("frontDeskSub")}
        action={
          <ActionButton
            type="button"
            data-label="register-student-btn"
            onClick={() => setForm(true)}
          >
            <i className="fa-solid fa-user-plus" aria-hidden="true" />
            <span>{t("registerStudent")}</span>
          </ActionButton>
        }
      />

      <Dialog
        open={info === "fees"}
        size="md"
        title={t("inscriptionFeeTitle")}
        closeLabel={t("close")}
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

      <Dialog open={form} size="lg" title={t("studentFormTitle")} closeLabel={t("close")} onClose={hide}>
        <StudentForm action="add" hide={hide} />
      </Dialog>

      <Dialog
        open={option !== ""}
        size="md"
        title={receiptTitle}
        closeLabel={t("close")}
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
        title={t("studentInfoTitle")}
        closeLabel={t("close")}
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
            title={t("unableToRenderStudentsTable")}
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
                    {t("rowsLabel")}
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
                      {t("all")}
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
              emptyMessage={t("noStudentsFound")}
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
                {t("calendarTitle")}
              </h3>
              <span className="font-mono-num text-xs text-muted">
                {date.toLocaleDateString(dateLocale, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
            <SafeBoundary variant="section" title={t("calendarUnavailable")}>
              <div className="niro-calendar">
                <Calendar locale={dateLocale} onChange={(newValue) => setDate(newValue)} value={date} />
              </div>
            </SafeBoundary>
          </div>
        </div>

        <div className="min-w-0 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-6">
          <SafeBoundary
            variant="section"
            title={t("studentDetailsUnavailable")}
            fallback={<DetailSkeleton variant="sidebar" />}
            resetKeys={[selectedUserId]}
          >
            {!selectedUserId ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center gap-3 text-center text-muted">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-md-on-primary-container">
                  <i className="fa-solid fa-user-graduate text-lg" aria-hidden="true" />
                </div>
                <p className="max-w-xs text-xs font-medium">
                  {t("selectStudentHint")}
                </p>
              </div>
            ) : userLoading && !user?.id ? (
              <DetailSkeleton variant="sidebar" />
            ) : userError ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FormErrorBanner message={userError} className="flex-1" />
                <ActionButton variant="secondary" size="sm" onClick={reloadUser}>
                  {t("retry")}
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
                      {t("studentWalletBalance")}
                    </h6>
                    <p className="font-mono-num mt-1 text-xl font-bold text-foreground">
                      {formatCurrency(user.wallet?.balance ?? 0, "DZD")}
                    </p>
                  </div>
                  <div className="no-print flex flex-wrap gap-2">
                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-label="wallet-deposit-btn"
                      onClick={(event) => {
                        event.preventDefault();
                        setOption("deposit");
                      }}
                    >
                      <i
                        className="fa-solid fa-arrow-down text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>{t("deposit")}</span>
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-label="wallet-withdraw-btn"
                      onClick={(event) => {
                        event.preventDefault();
                        setOption("withdraw");
                      }}
                    >
                      <i
                        className="fa-solid fa-arrow-up text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>{t("withdraw")}</span>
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
                          alt={user.firstname || t("roleStudent")}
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
                                aria-label={t("printStudentSummary")}
                              >
                                <i className="fa-solid fa-print text-xs" aria-hidden="true" />
                              </IconButton>
                            )}
                            onAfterPrint={() =>
                              notifySuccess(t("printingCompleted"))
                            }
                            content={() => UserRef}
                          />
                          {!user.student?.fee_inscription?.paid ? (
                            <IconButton
                              tone="danger"
                              size="sm"
                              aria-label={t("payInscriptionFee")}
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
                              title={t("inscriptionFeePaid")}
                              aria-label={t("inscriptionFeePaid")}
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
                    title={t("groupsLabel")}
                    subtitle={
                      group
                        ? t("filteringCheckoutsByGroup", { module: group.module })
                        : t("clickGroupToFilterCheckouts")
                    }
                    headerActions={
                      <ActionButton
                        type="button"
                        variant="primary"
                        size="sm"
                        data-label="register-group-btn"
                        onClick={() => setStep("register")}
                        className="no-print"
                      >
                        <i className="fa-solid fa-plus" aria-hidden="true" />
                        <span>{t("registerGroup")}</span>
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
                    emptyMessage={t("noGroupsEnrolled")}
                  />
                </div>

                <div className="space-y-2 border-t border-md-outline-variant pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h6 className="font-display text-sm font-semibold text-foreground">
                      {t("checkoutsTitle")}
                    </h6>
                    {group ? (
                      <ActionButton
                        type="button"
                        variant="ghost"
                        size="xs"
                        data-label="clear-group-filter-btn"
                        onClick={() => setGroup(null)}
                        className="no-print"
                      >
                        <i className="fa-solid fa-xmark" aria-hidden="true" />
                        <span>{t("clearGroupFilter", { module: group.module })}</span>
                      </ActionButton>
                    ) : null}
                  </div>
                  <SafeBoundary
                    variant="section"
                    title={t("checkoutsUnavailable")}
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
                    title={t("presencesTitle")}
                    columns={presenceColumns}
                    data={user?.student?.groups ?? []}
                    rowKey={(g, idx) => g.id ?? idx}
                    emptyMessage={t("noPresenceRecords")}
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
