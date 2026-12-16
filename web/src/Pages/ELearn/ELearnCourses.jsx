import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  Download,
  Edit3,
  GraduationCap,
  Play,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { extractApiErrors } from "@/config/axios.js";
import {
  createCourse,
  deleteCourse,
  enrollInCourse,
  isELearnPlanBlockedError,
  listCourseEnrollments,
  listCourses,
  resolveELearnAssetUrl,
} from "@/services/elearn.js";
import { fetchSchoolOptions } from "@/services/options.js";
import { fetchUsers } from "@/services/users.js";
import { exportPayoutsCsv, previewPayouts, settlePayout } from "@/services/payouts.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { DataTable } from "@/Components/UI/DataTable";
import { EmptyState, SearchInput, SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { ELearnPlanGateBanner } from "./ELearnPlanGateBanner";

export function ELearnCourses() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAtomValue(userAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const schools = useAtomValue(schoolsAtom);
  const activeSchool = schools?.find((s) => String(s.id) === String(activeSchoolId)) || schools?.[0] || null;
  const role = user?.role || window.localStorage.getItem("role") || "";
  const canCreate = ["admin", "owner", "employee", "teacher"].includes(role);
  const canManagePayouts = ["admin", "owner", "employee"].includes(role);

  const [courses, setCourses] = useState([]);
  const [levels, setLevels] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [schoolUsers, setSchoolUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [planBlocked, setPlanBlocked] = useState(false);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Quick Create Course Dialog
  const initialNewForm = {
    title: "",
    target_audience: "",
    price: "0",
    discount_price: "",
    teacher_id: "",
    cut_type: "percentage",
    cut_value: "30",
    level_id: "",
  };
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState(initialNewForm);

  const openCreateCourse = () => {
    setNewForm(initialNewForm);
    setCreateOpen(true);
  };

  // Enrollments & Staff Enroll Dialog
  const [enrollDialogCourse, setEnrollDialogCourse] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [targetUserId, setTargetUserId] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [enrolling, setEnrolling] = useState(false);

  // Course Teacher Payouts Dialog
  const [payoutsOpen, setPayoutsOpen] = useState(false);
  const [payoutRows, setPayoutRows] = useState([]);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [settlingKey, setSettlingKey] = useState("");

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setPlanBlocked(false);
    try {
      const res = await listCourses({
        search: search || undefined,
        level_id: levelFilter || undefined,
        status: statusFilter || undefined,
      });
      setCourses(res?.data || []);
    } catch (err) {
      if (isELearnPlanBlockedError(err)) {
        setPlanBlocked(true);
      } else {
        notifyError(extractApiErrors(err).message);
      }
    } finally {
      setLoading(false);
    }
  }, [search, levelFilter, statusFilter]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses, activeSchoolId]);

  useEffect(() => {
    fetchSchoolOptions(["levels", "teachers"])
      .then((res) => {
        setLevels(res?.levels || []);
        setTeachers(res?.teachers || []);
      })
      .catch(() => {});

    if (canManagePayouts) {
      fetchUsers({ perPage: 100 })
        .then((res) => {
          const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
          setSchoolUsers(list);
        })
        .catch(() => {});
    }
  }, [canManagePayouts, activeSchoolId]);

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    if (!newForm.title.trim()) {
      notifyError(t("titleRequired", { defaultValue: "Course title is required." }));
      return;
    }
    setCreating(true);
    try {
      const payload = {
        title: newForm.title.trim(),
        target_audience: newForm.target_audience.trim() || null,
        price: Number(newForm.price || 0),
        discount_price: newForm.discount_price !== "" ? Number(newForm.discount_price) : null,
        status: "draft",
        level_ids: newForm.level_id ? [newForm.level_id] : [],
        teachers: newForm.teacher_id
          ? [
              {
                teacher_id: newForm.teacher_id,
                cut_type: newForm.cut_type,
                cut_value: Number(newForm.cut_value || 0),
                is_primary: true,
              },
            ]
          : [],
      };
      const res = await createCourse(payload);
      notifySuccess(t("elearnCourseCreated", { defaultValue: "Course created. Opening curriculum builder..." }));
      setCreateOpen(false);
      if (res?.course?.id) {
        navigate(`/elearn/courses/${res.course.id}/edit`);
        return;
      }
      loadCourses();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setCreating(false);
    }
  };

  const handleSelfEnroll = async (course, method = "wallet") => {
    try {
      await enrollInCourse(course.id, { payment_method: method });
      notifySuccess(t("elearnEnrolledSuccess", { defaultValue: "Enrolled! Launching course player..." }));
      navigate(`/elearn/learn/${course.id}`);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const openEnrollments = async (course) => {
    setEnrollDialogCourse(course);
    setEnrollLoading(true);
    setTargetUserId("");
    try {
      const res = await listCourseEnrollments(course.id);
      setEnrollments(res?.data || []);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setEnrollLoading(false);
    }
  };

  const handleStaffEnroll = async (e) => {
    e.preventDefault();
    if (!enrollDialogCourse || !targetUserId) return;
    setEnrolling(true);
    try {
      await enrollInCourse(enrollDialogCourse.id, {
        user_id: targetUserId,
        payment_method: payMethod,
      });
      notifySuccess(t("elearnStudentEnrolled", { defaultValue: "Student enrolled in course." }));
      const res = await listCourseEnrollments(enrollDialogCourse.id);
      setEnrollments(res?.data || []);
      loadCourses();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setEnrolling(false);
    }
  };

  const handleDelete = async (course) => {
    const ok = await confirmAction({
      title: t("deleteConfirmTitle", { defaultValue: "Delete course?" }),
      text: course.title,
      confirmText: t("delete", { defaultValue: "Delete" }),
      confirmTone: "danger",
    });
    if (!ok) return;
    try {
      await deleteCourse(course.id);
      notifySuccess(t("deleted", { defaultValue: "Deleted successfully." }));
      loadCourses();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const openCoursePayouts = async () => {
    setPayoutsOpen(true);
    setPayoutsLoading(true);
    try {
      const res = await previewPayouts({ category: "elearn_course_teacher" });
      setPayoutRows(res?.data || []);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setPayoutsLoading(false);
    }
  };

  const handleSettleTeacher = async (row) => {
    if (!row?.unpaid_items?.length) return;
    setSettlingKey(row.recipient_key);
    try {
      await settlePayout({
        category: "elearn_course_teacher",
        recipient_key: row.recipient_key,
        recipient_type: row.recipient_type || "teacher",
        recipient_teacher_id: row.recipient_teacher_id,
        recipient_name: row.recipient_name,
        department_id: row.department_id,
        payment_method: "cash",
        items: row.unpaid_items,
      });
      notifySuccess(t("payoutSettledSuccess", { defaultValue: "Teacher payout recorded & settled." }));
      const res = await previewPayouts({ category: "elearn_course_teacher" });
      setPayoutRows(res?.data || []);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSettlingKey("");
    }
  };

  const payoutColumns = [
    { key: "recipient_name", header: t("teacher", { defaultValue: "Teacher" }), accessor: "recipient_name" },
    {
      key: "gross_collected",
      header: t("grossCollected", { defaultValue: "Gross Revenue" }),
      render: (r) => <span className="font-mono-num">{formatCurrency(r.gross_collected)}</span>,
    },
    {
      key: "earned_total",
      header: t("earned", { defaultValue: "Earned" }),
      render: (r) => <span className="font-mono-num">{formatCurrency(r.earned_total)}</span>,
    },
    {
      key: "already_paid",
      header: t("paid", { defaultValue: "Paid" }),
      render: (r) => <span className="font-mono-num text-emerald-600">{formatCurrency(r.already_paid)}</span>,
    },
    {
      key: "unpaid_balance",
      header: t("unpaidBalance", { defaultValue: "Unpaid" }),
      render: (r) => <span className="font-mono-num font-bold text-primary">{formatCurrency(r.unpaid_balance)}</span>,
    },
    {
      key: "actions",
      header: t("actions", { defaultValue: "Action" }),
      render: (r) =>
        Number(r.unpaid_balance) > 0 ? (
          <ActionButton
            size="xs"
            loading={settlingKey === r.recipient_key}
            onClick={() => handleSettleTeacher(r)}
          >
            {t("settlePayout", { defaultValue: "Pay Now" })}
          </ActionButton>
        ) : (
          <StatusBadge tone="success">{t("settled", { defaultValue: "Settled" })}</StatusBadge>
        ),
    },
  ];

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none";

  return (
    <SafeBoundary variant="section" title={t("elearnCourses", { defaultValue: "E-Learn Courses" })}>
      <div data-label="elearn-courses-page" className="space-y-6">
        {/* Create Course Dialog */}
        <Dialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          size="md"
          dataLabel="elearn-course-create-dialog"
          title={t("elearnCreateCourse", { defaultValue: "Create E-Learn Course" })}
          subtitle={t("elearnCreateCourseSub", {
            defaultValue: "Define course details, fixed price/discount & teacher cut, then build curriculum steps.",
          })}
        >
          <form onSubmit={handleCreateCourse} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-foreground">
                {t("courseTitle", { defaultValue: "Course Title" })} <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                value={newForm.title}
                onChange={(e) => setNewForm((p) => ({ ...p, title: e.target.value }))}
                placeholder={t("elearnCourseTitlePlaceholder", { defaultValue: "e.g. Complete BAC Physics Mastery" })}
                data-label="elearn-course-title-input"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground">
                {t("elearnTargetAudience", { defaultValue: "Who is this course for?" })}
              </label>
              <input
                type="text"
                value={newForm.target_audience}
                onChange={(e) => setNewForm((p) => ({ ...p, target_audience: e.target.value }))}
                placeholder={t("elearnAudiencePlaceholder", { defaultValue: "e.g. 3AS Science & Math candidates" })}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("price", { defaultValue: "Fixed Price (DZD)" })}
                </label>
                <input
                  type="number"
                  min={0}
                  value={newForm.price}
                  onChange={(e) => setNewForm((p) => ({ ...p, price: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("discountPrice", { defaultValue: "Discount Price (Optional)" })}
                </label>
                <input
                  type="number"
                  min={0}
                  value={newForm.discount_price}
                  onChange={(e) => setNewForm((p) => ({ ...p, discount_price: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("teacher", { defaultValue: "Lead Teacher" })}
                </label>
                <select
                  value={newForm.teacher_id}
                  onChange={(e) => setNewForm((p) => ({ ...p, teacher_id: e.target.value }))}
                  className={inputClass}
                >
                  <option value="">{t("selectTeacher", { defaultValue: "Select..." })}</option>
                  {teachers.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {[tc.user?.firstname, tc.user?.lastname].filter(Boolean).join(" ") || tc.id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("cutType", { defaultValue: "Teacher Cut Type" })}
                </label>
                <select
                  value={newForm.cut_type}
                  onChange={(e) => setNewForm((p) => ({ ...p, cut_type: e.target.value }))}
                  className={inputClass}
                >
                  <option value="percentage">{t("percentage", { defaultValue: "Percentage (%)" })}</option>
                  <option value="fixed">{t("fixed", { defaultValue: "Fixed (DZD)" })}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("cutValue", { defaultValue: "Cut Value" })}
                </label>
                <input
                  type="number"
                  min={0}
                  value={newForm.cut_value}
                  onChange={(e) => setNewForm((p) => ({ ...p, cut_value: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground">
                {t("level", { defaultValue: "Target Level (Optional)" })}
              </label>
              <select
                value={newForm.level_id}
                onChange={(e) => setNewForm((p) => ({ ...p, level_id: e.target.value }))}
                className={inputClass}
              >
                <option value="">{t("allLevels", { defaultValue: "All Levels" })}</option>
                {levels.map((lv) => (
                  <option key={lv.id} value={lv.id}>
                    {[lv.education, lv.year, lv.specialty].filter(Boolean).join(" · ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 border-t border-md-outline-variant pt-4">
              <ActionButton variant="secondary" type="button" onClick={() => setCreateOpen(false)}>
                {t("cancel", { defaultValue: "Cancel" })}
              </ActionButton>
              <ActionButton type="submit" loading={creating} data-label="elearn-course-create-submit">
                {t("elearnCreateAndEdit", { defaultValue: "Create & Add Content" })}
              </ActionButton>
            </div>
          </form>
        </Dialog>

        {/* Enrollments Dialog */}
        <Dialog
          open={Boolean(enrollDialogCourse)}
          onClose={() => setEnrollDialogCourse(null)}
          size="lg"
          dataLabel="elearn-course-enrollments-dialog"
          title={
            enrollDialogCourse
              ? `${t("elearnEnrollments", { defaultValue: "Enrollments" })} · ${enrollDialogCourse.title}`
              : ""
          }
        >
          <div className="space-y-4">
            {canManagePayouts && (
              <form onSubmit={handleStaffEnroll} className="flex flex-col gap-2 rounded-2xl border border-md-outline-variant bg-md-surface-low p-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-foreground">
                    {t("student", { defaultValue: "Enroll User / Student" })}
                  </label>
                  <select
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                    data-label="elearn-enroll-user-select"
                    className={inputClass}
                  >
                    <option value="">{t("selectStudent", { defaultValue: "Select user..." })}</option>
                    {schoolUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {[u.firstname, u.lastname].filter(Boolean).join(" ") || u.email} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-36">
                  <label className="block text-xs font-medium text-foreground">
                    {t("paymentMethod", { defaultValue: "Method" })}
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    data-label="elearn-enroll-method-select"
                    className={inputClass}
                  >
                    <option value="cash">{t("cash", { defaultValue: "Cash" })}</option>
                    <option value="wallet">{t("wallet", { defaultValue: "Wallet" })}</option>
                    <option value="bank_transfer">{t("bankTransfer", { defaultValue: "Transfer" })}</option>
                    <option value="free">{t("free", { defaultValue: "Free" })}</option>
                  </select>
                </div>
                <ActionButton type="submit" loading={enrolling} disabled={!targetUserId} data-label="elearn-enroll-submit-btn">
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("enroll", { defaultValue: "Enroll" })}</span>
                </ActionButton>
              </form>
            )}

            {enrollLoading ? (
              <div className="py-6 text-center text-xs text-muted">{t("loading", { defaultValue: "Loading..." })}</div>
            ) : enrollments.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted">
                {t("elearnNoEnrollmentsYet", { defaultValue: "No enrollments recorded for this course yet." })}
              </div>
            ) : (
              <div className="max-h-72 divide-y divide-md-outline-variant overflow-y-auto rounded-2xl border border-md-outline-variant">
                {enrollments.map((en) => {
                  const u = en.student?.user || en.user;
                  const name = [u?.firstname, u?.lastname].filter(Boolean).join(" ") || u?.email || "Student";
                  return (
                    <div key={en.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                      <div>
                        <div className="font-semibold text-foreground">{name}</div>
                        <div className="text-muted">
                          {en.payment_method} · {formatCurrency(en.paid_price)}
                        </div>
                      </div>
                      <StatusBadge tone="primary">{Math.round(en.progress_percent)}%</StatusBadge>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Dialog>

        {/* Course Teacher Payouts Dialog */}
        <Dialog
          open={payoutsOpen}
          onClose={() => setPayoutsOpen(false)}
          size="xl"
          dataLabel="elearn-course-payouts-dialog"
          title={t("elearnCourseTeacherPayouts", { defaultValue: "E-Learn Course Teacher Payouts" })}
          subtitle={t("elearnCoursePayoutsSub", {
            defaultValue: "Traced fixed and percentage course teacher earnings with anti-double-pay settlement.",
          })}
        >
          <div className="space-y-4">
            <div className="flex justify-end">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => exportPayoutsCsv({ category: "elearn_course_teacher" }, "elearn-course-payouts.csv")}
                data-label="elearn-course-payouts-export-csv"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("exportExcelCsv", { defaultValue: "Export Excel CSV" })}</span>
              </ActionButton>
            </div>
            <DataTable
              columns={payoutColumns}
              data={payoutRows}
              loading={payoutsLoading}
              rowKey={(r) => r.recipient_key}
            />
          </div>
        </Dialog>

        <SectionHeader
          title={t("elearnCourses", { defaultValue: "Courses & Curriculum" })}
          subtitle={t("elearnCoursesSub", {
            defaultValue: "Udemy-style courses with Markdown+Images, PowerPoint slides, video streaming & resume tracking.",
          })}
          action={
            !planBlocked && (
              <div className="flex flex-wrap items-center gap-2">
                {canManagePayouts && (
                  <ActionButton variant="secondary" size="sm" onClick={openCoursePayouts} data-label="elearn-course-payouts-btn">
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("teacherPayouts", { defaultValue: "Course Payouts" })}</span>
                  </ActionButton>
                )}
                {canCreate && (
                  <ActionButton onClick={openCreateCourse} data-label="elearn-create-course-btn">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("elearnCreateCourse", { defaultValue: "Create Course" })}</span>
                  </ActionButton>
                )}
              </div>
            )
          }
        />

        {planBlocked ? (
          <ELearnPlanGateBanner school={activeSchool} />
        ) : (
          <>
            <div className="flex flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-4 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder={t("elearnSearchCourses", { defaultValue: "Search courses by title or target audience..." })}
                className="flex-1 bg-md-surface-lowest"
              />
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                data-label="elearn-courses-level-filter"
                className="h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">{t("allLevels", { defaultValue: "All Levels" })}</option>
                {levels.map((lv) => (
                  <option key={lv.id} value={lv.id}>
                    {[lv.education, lv.year, lv.specialty].filter(Boolean).join(" · ")}
                  </option>
                ))}
              </select>
              {canCreate && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  data-label="elearn-courses-status-filter"
                  className="h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                >
                  <option value="">{t("allStatuses", { defaultValue: "All Statuses" })}</option>
                  <option value="published">{t("published", { defaultValue: "Published" })}</option>
                  <option value="draft">{t("draft", { defaultValue: "Draft" })}</option>
                </select>
              )}
            </div>

            {loading ? (
              <CardGridSkeleton count={6} columns={3} />
            ) : courses.length === 0 ? (
              <EmptyState
                title={t("elearnNoCourses", { defaultValue: "No courses available" })}
                description={t("elearnNoCoursesDesc", {
                  defaultValue: "Create a structured course with Markdown reading steps, PowerPoint slides, and videos.",
                })}
                actionLabel={canCreate ? t("elearnCreateCourse", { defaultValue: "Create Course" }) : undefined}
                onAction={canCreate ? openCreateCourse : undefined}
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {courses.map((course) => {
                  const myEnroll = course.my_enrollment;
                  const hasDiscount = Number(course.effective_price) < Number(course.price);
                  return (
                    <article
                      key={course.id}
                      data-label={`course-card-${course.id}`}
                      className="flex flex-col overflow-hidden rounded-[26px] border border-md-outline-variant bg-md-surface-lowest"
                    >
                      {course.cover_image ? (
                        <img
                          src={resolveELearnAssetUrl(course.cover_image)}
                          alt={course.title}
                          className="h-40 w-full border-b border-md-outline-variant object-cover"
                        />
                      ) : (
                        <div className="flex h-32 items-center justify-center border-b border-md-outline-variant bg-gradient-to-br from-md-primary-container/50 to-md-secondary-container/40 text-primary">
                          <GraduationCap className="h-10 w-10" aria-hidden="true" />
                        </div>
                      )}

                      <div className="flex flex-1 flex-col justify-between space-y-4 p-5">
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-lg font-bold text-foreground line-clamp-2">
                              {course.title}
                            </h3>
                            <StatusBadge tone={course.status === "published" ? "success" : "neutral"}>
                              {course.status}
                            </StatusBadge>
                          </div>

                          {course.target_audience && (
                            <p className="line-clamp-2 text-xs text-muted">{course.target_audience}</p>
                          )}

                          <div className="flex flex-wrap gap-1.5">
                            {(course.levels || []).map((lv) => (
                              <span
                                key={lv.id}
                                className="rounded-full bg-md-surface-container px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                              >
                                {[lv.education, lv.year].filter(Boolean).join(" ")}
                              </span>
                            ))}
                            {(course.course_teachers || []).map((ct) => {
                              const tName = [ct.teacher?.user?.firstname, ct.teacher?.user?.lastname]
                                .filter(Boolean)
                                .join(" ");
                              return (
                                <span
                                  key={ct.id}
                                  className="rounded-full border border-md-outline-variant px-2.5 py-0.5 text-[11px] text-muted"
                                >
                                  {tName || "Teacher"}
                                  {course.can_edit
                                    ? ` (${ct.cut_type === "fixed" ? formatCurrency(ct.cut_value) : `${ct.cut_value}%`})`
                                    : ""}
                                </span>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              {course.lessons_count ?? 0} {t("lessons", { defaultValue: "steps" })}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" aria-hidden="true" />
                              {course.active_enrollments_count ?? 0} {t("enrolled", { defaultValue: "enrolled" })}
                            </span>
                          </div>

                          {myEnroll && (
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] font-medium text-primary">
                                <span>{t("progress", { defaultValue: "Progress" })}</span>
                                <span>{Math.round(myEnroll.progress_percent)}%</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-md-surface-container">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${Math.min(100, Math.round(myEnroll.progress_percent))}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="space-y-3 border-t border-md-outline-variant/60 pt-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono-num text-lg font-bold text-foreground">
                                {Number(course.effective_price) === 0
                                  ? t("free", { defaultValue: "Free" })
                                  : formatCurrency(course.effective_price)}
                              </span>
                              {hasDiscount && (
                                <span className="font-mono-num text-xs text-muted line-through">
                                  {formatCurrency(course.price)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {myEnroll || course.can_edit ? (
                              <ActionButton
                                size="sm"
                                onClick={() => navigate(`/elearn/learn/${course.id}`)}
                                className="flex-1"
                                data-label={`play-course-${course.id}`}
                              >
                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {myEnroll
                                    ? t("elearnContinueBtn", { defaultValue: "Continue" })
                                    : t("preview", { defaultValue: "Preview" })}
                                </span>
                              </ActionButton>
                            ) : (
                              <ActionButton
                                size="sm"
                                onClick={() =>
                                  handleSelfEnroll(course, Number(course.effective_price) <= 0 ? "free" : "wallet")
                                }
                                className="flex-1"
                                data-label={`enroll-course-${course.id}`}
                              >
                                <span>
                                  {Number(course.effective_price) <= 0
                                    ? t("elearnEnrollFree", { defaultValue: "Enroll Free" })
                                    : t("elearnEnrollWallet", { defaultValue: "Enroll with Wallet" })}
                                </span>
                              </ActionButton>
                            )}

                            {course.can_edit && (
                              <>
                                <ActionButton
                                  variant="secondary"
                                  size="icon-sm"
                                  onClick={() => navigate(`/elearn/courses/${course.id}/edit`)}
                                  aria-label={t("editCurriculum", { defaultValue: "Edit Course & Steps" })}
                                  tooltip={t("editCurriculum", { defaultValue: "Edit Course & Steps" })}
                                  data-label={`edit-course-${course.id}`}
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                </ActionButton>
                                <ActionButton
                                  variant="secondary"
                                  size="icon-sm"
                                  onClick={() => openEnrollments(course)}
                                  aria-label={t("elearnEnrollments", { defaultValue: "Enrollments" })}
                                  tooltip={t("elearnEnrollments", { defaultValue: "Enrollments" })}
                                  data-label={`course-enrollments-${course.id}`}
                                >
                                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                </ActionButton>
                                <ActionButton
                                  variant="danger-subtle"
                                  size="icon-sm"
                                  onClick={() => handleDelete(course)}
                                  aria-label={t("delete", { defaultValue: "Delete" })}
                                  tooltip={t("delete", { defaultValue: "Delete" })}
                                  data-label={`delete-course-${course.id}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </ActionButton>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </SafeBoundary>
  );
}

export default ELearnCourses;
