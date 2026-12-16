import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  ImagePlus,
  Layers,
  Play,
  Plus,
  Presentation,
  Save,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import {
  createCourseLesson,
  createCourseSection,
  deleteCourseLesson,
  deleteCourseSection,
  getCourse,
  resolveELearnAssetUrl,
  updateCourse,
  updateCourseLesson,
  uploadELearnMedia,
} from "@/services/elearn.js";
import { fetchSchoolOptions } from "@/services/options.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { StatusBadge } from "@/Components/UI/Primitives";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { renderMarkdownToHtml } from "./utils/markdownRenderer.js";

export function CourseBuilder() {
  const { courseId } = useParams();
  const { t } = useTranslation();

  const [course, setCourse] = useState(null);
  const [levels, setLevels] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("details");

  // Course Details Form
  const [details, setDetails] = useState({
    title: "",
    target_audience: "",
    description: "",
    delivery_mode: "online",
    status: "draft",
    has_certificate: true,
    price: "0",
    discount_price: "",
    discount_percent: "",
    level_ids: [],
    teachers: [],
  });
  const [coverFile, setCoverFile] = useState(null);

  // Sections & Lessons Editor
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [editingLessonId, setEditingLessonId] = useState(null);
  const [lessonForm, setLessonForm] = useState({
    section_id: "",
    title: "",
    description: "",
    content_type: "markdown",
    content_md: "# Lesson Heading\n\nWrite rich learning notes here.",
    stream_url: "",
    duration_seconds: "300",
    is_preview: false,
    slides_json: [{ index: 1, type: "slide", title: "Slide 1", bullets: ["Key takeaway"], notes: "", images: [] }],
  });
  const [lessonFile, setLessonFile] = useState(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [savingLesson, setSavingLesson] = useState(false);

  const loadCourse = useCallback(async (syncDetails = true) => {
    if (syncDetails) setLoading(true);
    try {
      const [cRes, optRes] = await Promise.all([
        getCourse(courseId),
        syncDetails ? fetchSchoolOptions(["levels", "teachers"]) : Promise.resolve(null),
      ]);
      const c = cRes?.course;
      setCourse(c);
      if (optRes) {
        setLevels(optRes?.levels || []);
        setTeachers(optRes?.teachers || []);
      }

      if (c && syncDetails) {
        setDetails({
          title: c.title || "",
          target_audience: c.target_audience || "",
          description: c.description || "",
          delivery_mode: c.delivery_mode || "online",
          status: c.status || "draft",
          has_certificate: Boolean(c.has_certificate),
          price: String(c.price ?? 0),
          discount_price: c.discount_price !== null && c.discount_price !== undefined ? String(c.discount_price) : "",
          discount_percent: c.discount_percent !== null && c.discount_percent !== undefined ? String(c.discount_percent) : "",
          level_ids: (c.levels || []).map((l) => l.id),
          teachers: (c.course_teachers || []).map((ct) => ({
            teacher_id: ct.teacher_id,
            cut_type: ct.cut_type || "percentage",
            cut_value: String(ct.cut_value ?? 0),
            is_primary: Boolean(ct.is_primary),
          })),
        });
        if (c.sections?.length > 0) {
          setSelectedSectionId((prev) => prev || c.sections[0].id);
        }
      }
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      if (syncDetails) setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadCourse(true);
  }, [loadCourse]);

  const handleSaveDetails = async (e) => {
    e?.preventDefault?.();
    if (!details.title.trim()) {
      notifyError(t("titleRequired", { defaultValue: "Course title is required." }));
      return;
    }
    setSaving(true);
    try {
      const jsonPayload = {
        title: details.title.trim(),
        target_audience: details.target_audience || null,
        description: details.description || null,
        delivery_mode: details.delivery_mode,
        status: details.status,
        has_certificate: Boolean(details.has_certificate),
        price: Number(details.price || 0),
        discount_price: details.discount_price !== "" ? Number(details.discount_price) : null,
        discount_percent: details.discount_percent !== "" ? Number(details.discount_percent) : null,
        level_ids: details.level_ids,
        teachers: details.teachers.map((tc) => ({
          teacher_id: tc.teacher_id,
          cut_type: tc.cut_type,
          cut_value: Number(tc.cut_value || 0),
          is_primary: Boolean(tc.is_primary),
        })),
      };

      if (coverFile) {
        const formPayload = new FormData();
        formPayload.append("cover_file", coverFile);
        formPayload.append("title", details.title.trim());
        formPayload.append("target_audience", details.target_audience || "");
        formPayload.append("description", details.description || "");
        formPayload.append("delivery_mode", details.delivery_mode);
        formPayload.append("status", details.status);
        formPayload.append("has_certificate", details.has_certificate ? "1" : "0");
        formPayload.append("price", String(Number(details.price || 0)));
        formPayload.append("discount_price", details.discount_price ?? "");
        formPayload.append("discount_percent", details.discount_percent ?? "");
        details.level_ids.forEach((lid, idx) => formPayload.append(`level_ids[${idx}]`, lid));
        details.teachers.forEach((tc, idx) => {
          formPayload.append(`teachers[${idx}][teacher_id]`, tc.teacher_id);
          formPayload.append(`teachers[${idx}][cut_type]`, tc.cut_type);
          formPayload.append(`teachers[${idx}][cut_value]`, String(Number(tc.cut_value || 0)));
          formPayload.append(`teachers[${idx}][is_primary]`, tc.is_primary ? "1" : "0");
        });
        await updateCourse(courseId, formPayload);
        if (details.level_ids.length === 0 || details.teachers.length === 0) {
          await updateCourse(courseId, {
            level_ids: details.level_ids,
            teachers: jsonPayload.teachers,
          });
        }
      } else {
        await updateCourse(courseId, jsonPayload);
      }
      setCoverFile(null);
      notifySuccess(t("saved", { defaultValue: "Course saved." }));
      await loadCourse(false);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddSection = async (e) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    try {
      const res = await createCourseSection(courseId, { title: newSectionTitle.trim() });
      setNewSectionTitle("");
      if (res?.section?.id) setSelectedSectionId(res.section.id);
      loadCourse(false);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const handleDeleteSection = async (sectionId) => {
    const ok = await confirmAction({
      title: t("deleteConfirmTitle", { defaultValue: "Delete section?" }),
      text: t("elearnDeleteSectionMsg", { defaultValue: "Lessons remain accessible if moved." }),
      confirmTone: "danger",
    });
    if (!ok) return;
    try {
      await deleteCourseSection(sectionId);
      loadCourse(false);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const selectLessonToEdit = (lesson) => {
    setEditingLessonId(lesson.id);
    setLessonFile(null);
    setUploadPct(0);
    setLessonForm({
      section_id: lesson.section_id || "",
      title: lesson.title || "",
      description: lesson.description || "",
      content_type: lesson.content_type || "markdown",
      content_md: lesson.content_md || "",
      stream_url: lesson.stream_url || "",
      duration_seconds: String(lesson.duration_seconds ?? 0),
      is_preview: Boolean(lesson.is_preview),
      slides_json: Array.isArray(lesson.slides_json) && lesson.slides_json.length > 0
        ? lesson.slides_json
        : [{ index: 1, type: "slide", title: "Slide 1", bullets: [], notes: "", images: [] }],
    });
  };

  const resetLessonEditor = () => {
    setEditingLessonId(null);
    setLessonFile(null);
    setUploadPct(0);
    setLessonForm({
      section_id: selectedSectionId || course?.sections?.[0]?.id || "",
      title: "",
      description: "",
      content_type: "markdown",
      content_md: "# Topic Overview\n\n- Concept 1\n- Concept 2\n",
      stream_url: "",
      duration_seconds: "300",
      is_preview: false,
      slides_json: [{ index: 1, type: "slide", title: "Slide 1", bullets: ["Key point"], notes: "", images: [] }],
    });
  };

  const handleUploadMdImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadELearnMedia(file);
      if (res?.url) {
        setLessonForm((p) => ({
          ...p,
          content_md: `${p.content_md || ""}\n\n![${file.name.replace(/\.[^.]+$/, "")}](${res.url})\n`,
        }));
        notifySuccess(t("imageInserted", { defaultValue: "Image inserted into Markdown." }));
      }
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      e.target.value = "";
    }
  };

  const handleSaveLesson = async (e) => {
    e.preventDefault();
    if (!lessonForm.title.trim()) {
      notifyError(t("titleRequired", { defaultValue: "Step title is required." }));
      return;
    }
    setSavingLesson(true);
    setUploadPct(0);
    try {
      const formData = new FormData();
      formData.append("section_id", lessonForm.section_id || "");
      formData.append("title", lessonForm.title.trim());
      formData.append("description", lessonForm.description || "");
      formData.append("content_type", lessonForm.content_type);
      formData.append("content_md", lessonForm.content_md || "");
      formData.append("stream_url", lessonForm.stream_url || "");
      formData.append("duration_seconds", String(Math.max(0, Number(lessonForm.duration_seconds) || 0)));
      formData.append("is_preview", lessonForm.is_preview ? "1" : "0");
      if (lessonForm.content_type === "slides") {
        formData.append("slides_json", JSON.stringify(lessonForm.slides_json || []));
      }
      if (lessonFile) {
        formData.append("media_file", lessonFile);
      }

      const onProgress = (evt) => {
        if (evt.total) setUploadPct(Math.round((evt.loaded * 100) / evt.total));
      };

      if (editingLessonId) {
        const res = await updateCourseLesson(editingLessonId, formData, onProgress);
        notifySuccess(t("lessonUpdated", { defaultValue: "Course step updated." }));
        if (res?.lesson) selectLessonToEdit(res.lesson);
      } else {
        const res = await createCourseLesson(courseId, formData, onProgress);
        notifySuccess(t("lessonAdded", { defaultValue: "Course step added." }));
        if (res?.lesson) selectLessonToEdit(res.lesson);
      }
      setLessonFile(null);
      loadCourse(false);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId) => {
    const ok = await confirmAction({
      title: t("deleteConfirmTitle", { defaultValue: "Delete step?" }),
      confirmTone: "danger",
    });
    if (!ok) return;
    try {
      await deleteCourseLesson(lessonId);
      if (editingLessonId === lessonId) resetLessonEditor();
      loadCourse(false);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const effectivePreview = (() => {
    const base = Math.max(0, Number(details.price || 0));
    if (details.discount_price !== "") {
      return Math.max(0, Math.min(base, Number(details.discount_price)));
    }
    if (details.discount_percent !== "") {
      const pct = Math.max(0, Math.min(100, Number(details.discount_percent)));
      return Math.round(base * (1 - pct / 100) * 100) / 100;
    }
    return base;
  })();

  const inputClass =
    "mt-1 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none";

  if (loading && !course) {
    return <div className="p-8 text-center text-sm text-muted">{t("loading", { defaultValue: "Loading course studio..." })}</div>;
  }

  return (
    <SafeBoundary variant="section" title={t("courseBuilder", { defaultValue: "Course Builder" })}>
      <div data-label="course-builder-page" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
          <div className="flex items-center gap-3">
            <ActionTooltip label={t("backToCourses", { defaultValue: "Back to Courses" })}>
              <Link
                to="/elearn/courses"
                aria-label={t("backToCourses", { defaultValue: "Back to Courses" })}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-foreground hover:bg-md-surface-high"
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </ActionTooltip>
            <div>
              <h1 className="font-display text-lg font-bold text-foreground">
                {details.title || t("courseBuilder", { defaultValue: "Course Studio" })}
              </h1>
              <div className="flex items-center gap-2 text-xs text-muted">
                <StatusBadge tone={details.status === "published" ? "success" : "neutral"}>
                  {details.status}
                </StatusBadge>
                <span className="font-mono-num">{formatCurrency(effectivePreview)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/elearn/learn/${courseId}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-4 text-xs font-medium text-foreground hover:bg-md-surface-high"
            >
              <Play className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{t("previewPlayer", { defaultValue: "Preview Player" })}</span>
            </Link>
            <ActionButton onClick={handleSaveDetails} loading={saving} data-label="course-builder-save-btn">
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("saveCourse", { defaultValue: "Save Course" })}</span>
            </ActionButton>
          </div>
        </div>

        {/* Studio Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-1">
          {[
            { id: "details", label: t("elearnTabDetails", { defaultValue: "Details & Levels" }) },
            { id: "pricing", label: t("elearnTabPricingCuts", { defaultValue: "Pricing & Teacher Cuts" }) },
            { id: "curriculum", label: t("elearnTabCurriculum", { defaultValue: "Curriculum Steps" }) },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              data-label={`course-builder-tab-${tab.id}`}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? "bg-primary text-on-primary"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "details" && (
          <form onSubmit={handleSaveDetails} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-2">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("courseTitle", { defaultValue: "Course Title" })}
                </label>
                <input
                  type="text"
                  value={details.title}
                  onChange={(e) => setDetails((p) => ({ ...p, title: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("elearnTargetAudience", { defaultValue: "To Who (Target Audience)" })}
                </label>
                <input
                  type="text"
                  value={details.target_audience}
                  onChange={(e) => setDetails((p) => ({ ...p, target_audience: e.target.value }))}
                  placeholder={t("elearnAudiencePlaceholder", { defaultValue: "Who should take this course?" })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("description", { defaultValue: "Full Description" })}
                </label>
                <textarea
                  rows={5}
                  value={details.description}
                  onChange={(e) => setDetails((p) => ({ ...p, description: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  {t("levels", { defaultValue: "Target Levels" })}
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {levels.map((lv) => {
                    const checked = details.level_ids.includes(lv.id);
                    return (
                      <label
                        key={lv.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                          checked ? "border-primary bg-md-primary-container/35 font-semibold" : "border-md-outline-variant"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDetails((p) => ({
                              ...p,
                              level_ids: checked
                                ? p.level_ids.filter((id) => id !== lv.id)
                                : [...p.level_ids, lv.id],
                            }))
                          }
                          className="accent-primary"
                        />
                        <span>{[lv.education, lv.year, lv.specialty].filter(Boolean).join(" · ")}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("status", { defaultValue: "Publication Status" })}
                </label>
                <select
                  value={details.status}
                  onChange={(e) => setDetails((p) => ({ ...p, status: e.target.value }))}
                  className={inputClass}
                >
                  <option value="draft">{t("draft", { defaultValue: "Draft" })}</option>
                  <option value="published">{t("published", { defaultValue: "Published" })}</option>
                  <option value="archived">{t("archived", { defaultValue: "Archived" })}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("elearnDeliveryMode", { defaultValue: "Delivery Mode" })}
                </label>
                <select
                  value={details.delivery_mode}
                  onChange={(e) => setDetails((p) => ({ ...p, delivery_mode: e.target.value }))}
                  className={inputClass}
                >
                  <option value="online">{t("elearnOnline", { defaultValue: "Online" })}</option>
                  <option value="in_class">{t("elearnInClass", { defaultValue: "In-Class" })}</option>
                  <option value="hybrid">{t("hybrid", { defaultValue: "Hybrid" })}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("coverImage", { defaultValue: "Cover Image" })}
                </label>
                {course?.cover_image && (
                  <img
                    src={resolveELearnAssetUrl(course.cover_image)}
                    alt=""
                    className="mt-1.5 h-32 w-full rounded-xl border border-md-outline-variant object-cover"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="mt-2 block w-full text-xs text-muted file:me-3 file:rounded-full file:border-0 file:bg-md-primary-container file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-md-on-primary-container"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-md-outline-variant p-3 text-xs">
                <input
                  type="checkbox"
                  checked={details.has_certificate}
                  onChange={(e) => setDetails((p) => ({ ...p, has_certificate: e.target.checked }))}
                  className="accent-primary"
                />
                <span className="font-medium text-foreground">
                  {t("elearnCertificateIncluded", { defaultValue: "Certificate on 100% completion" })}
                </span>
              </label>
            </div>
          </form>
        )}

        {activeTab === "pricing" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
              <h3 className="font-display text-base font-bold text-foreground">
                {t("elearnFixedPricingDiscount", { defaultValue: "Fixed Course Price & Discount" })}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    {t("price", { defaultValue: "Price (DZD)" })}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={details.price}
                    onChange={(e) => setDetails((p) => ({ ...p, price: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    {t("discountPrice", { defaultValue: "Discount Price" })}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={details.discount_price}
                    onChange={(e) => setDetails((p) => ({ ...p, discount_price: e.target.value, discount_percent: "" }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    {t("discountPercent", { defaultValue: "Discount (%)" })}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={details.discount_percent}
                    onChange={(e) => setDetails((p) => ({ ...p, discount_percent: e.target.value, discount_price: "" }))}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="rounded-2xl bg-md-surface-low p-4 text-sm">
                <span className="text-muted">{t("effectiveCheckoutPrice", { defaultValue: "Effective Student Checkout Price" })}: </span>
                <strong className="font-mono-num text-primary">{formatCurrency(effectivePreview)}</strong>
              </div>
            </div>

            <div className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-foreground">
                  {t("elearnTeachersCuts", { defaultValue: "Teachers & Revenue Cuts" })}
                </h3>
                <ActionButton
                  size="xs"
                  variant="secondary"
                  onClick={() =>
                    setDetails((p) => ({
                      ...p,
                      teachers: [
                        ...p.teachers,
                        { teacher_id: teachers[0]?.id || "", cut_type: "percentage", cut_value: "30", is_primary: p.teachers.length === 0 },
                      ],
                    }))
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("addTeacher", { defaultValue: "Add Teacher" })}</span>
                </ActionButton>
              </div>

              <div className="space-y-3">
                {details.teachers.map((row, idx) => {
                  const estShare =
                    row.cut_type === "fixed"
                      ? Number(row.cut_value || 0)
                      : Math.round((effectivePreview * Number(row.cut_value || 0)) / 100);
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-2xl border border-md-outline-variant bg-md-surface-low p-3 sm:grid-cols-12 sm:items-center"
                    >
                      <select
                        value={row.teacher_id}
                        onChange={(e) =>
                          setDetails((p) => ({
                            ...p,
                            teachers: p.teachers.map((x, i) => (i === idx ? { ...x, teacher_id: e.target.value } : x)),
                          }))
                        }
                        className="rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 text-xs sm:col-span-5"
                      >
                        <option value="">{t("selectTeacher", { defaultValue: "Select..." })}</option>
                        {teachers.map((tc) => (
                          <option key={tc.id} value={tc.id}>
                            {[tc.user?.firstname, tc.user?.lastname].filter(Boolean).join(" ") || tc.id}
                          </option>
                        ))}
                      </select>

                      <select
                        value={row.cut_type}
                        onChange={(e) =>
                          setDetails((p) => ({
                            ...p,
                            teachers: p.teachers.map((x, i) => (i === idx ? { ...x, cut_type: e.target.value } : x)),
                          }))
                        }
                        className="rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 text-xs sm:col-span-3"
                      >
                        <option value="percentage">%</option>
                        <option value="fixed">DZD</option>
                      </select>

                      <input
                        type="number"
                        min={0}
                        value={row.cut_value}
                        onChange={(e) =>
                          setDetails((p) => ({
                            ...p,
                            teachers: p.teachers.map((x, i) => (i === idx ? { ...x, cut_value: e.target.value } : x)),
                          }))
                        }
                        className="rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 font-mono text-xs sm:col-span-2"
                      />

                      <div className="flex items-center justify-end gap-1 sm:col-span-2">
                        <span className="font-mono-num text-[11px] font-semibold text-primary">
                          {formatCurrency(estShare)}
                        </span>
                        <ActionTooltip label={t("removeTeacher", { defaultValue: "Remove teacher" })}>
                          <button
                            type="button"
                            aria-label={t("removeTeacher", { defaultValue: "Remove teacher" })}
                            onClick={() =>
                              setDetails((p) => ({
                                ...p,
                                teachers: p.teachers.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 text-danger hover:opacity-80"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </ActionTooltip>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === "curriculum" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Sections & Steps Tree */}
            <div className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-foreground">
                  <Layers className="h-4 w-4 text-primary" />
                  <span>{t("curriculumSections", { defaultValue: "Sections & Steps" })}</span>
                </h3>
                <ActionButton size="xs" onClick={resetLessonEditor}>
                  <Plus className="h-3 w-3" />
                  <span>{t("newStep", { defaultValue: "New Step" })}</span>
                </ActionButton>
              </div>

              <form onSubmit={handleAddSection} className="flex gap-2">
                <input
                  type="text"
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  placeholder={t("elearnAddSectionPlaceholder", { defaultValue: "New section title..." })}
                  className="h-9 flex-1 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 text-xs focus:border-primary focus:outline-none"
                />
                <ActionButton size="xs" type="submit">{t("add", { defaultValue: "Add" })}</ActionButton>
              </form>

              <div className="space-y-3">
                {(course?.sections || []).map((sec) => (
                  <div key={sec.id} className="overflow-hidden rounded-2xl border border-md-outline-variant bg-md-surface-low">
                    <div className="flex items-center justify-between gap-2 border-b border-md-outline-variant px-3 py-2">
                      <span className="truncate text-xs font-bold text-foreground">{sec.title}</span>
                      <ActionTooltip label={t("elearnDeleteSection", { defaultValue: "Delete section" })}>
                        <button
                          type="button"
                          aria-label={t("elearnDeleteSection", { defaultValue: "Delete section" })}
                          onClick={() => handleDeleteSection(sec.id)}
                          className="text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </ActionTooltip>
                    </div>
                    <div className="divide-y divide-md-outline-variant/60">
                      {(sec.lessons || []).map((ls) => (
                        <div
                          key={ls.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors ${
                            editingLessonId === ls.id ? "bg-md-primary-container/50 font-semibold text-foreground" : "hover:bg-md-surface-high"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => selectLessonToEdit(ls)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-start"
                          >
                            {ls.content_type === "slides" ? (
                              <Presentation className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            ) : ls.content_type === "video" || ls.content_type === "stream" ? (
                              <Video className="h-3.5 w-3.5 shrink-0 text-primary" />
                            ) : (
                              <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            )}
                            <span className="truncate">{ls.title}</span>
                          </button>
                          <ActionTooltip label={t("elearnDeleteStep", { defaultValue: "Delete step" })}>
                            <button
                              type="button"
                              aria-label={t("elearnDeleteStep", { defaultValue: "Delete step" })}
                              onClick={() => handleDeleteLesson(ls.id)}
                              className="text-muted hover:text-danger"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </ActionTooltip>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {((course?.lessons || []).some((ls) => !ls.section_id)) && (
                  <div data-label="course-unassigned-steps" className="overflow-hidden rounded-2xl border border-md-outline-variant bg-md-surface-low">
                    <div className="border-b border-md-outline-variant px-3 py-2">
                      <span className="truncate text-xs font-bold text-foreground">
                        {t("elearnUnassignedSteps", { defaultValue: "Unassigned Steps" })}
                      </span>
                    </div>
                    <div className="divide-y divide-md-outline-variant/60">
                      {(course?.lessons || [])
                        .filter((ls) => !ls.section_id)
                        .map((ls) => (
                          <div
                            key={ls.id}
                            className={`flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors ${
                              editingLessonId === ls.id ? "bg-md-primary-container/50 font-semibold text-foreground" : "hover:bg-md-surface-high"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => selectLessonToEdit(ls)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-start"
                            >
                              {ls.content_type === "slides" ? (
                                <Presentation className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                              ) : ls.content_type === "video" || ls.content_type === "stream" ? (
                                <Video className="h-3.5 w-3.5 shrink-0 text-primary" />
                              ) : (
                                <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              )}
                              <span className="truncate">{ls.title}</span>
                            </button>
                            <ActionTooltip label={t("elearnDeleteStep", { defaultValue: "Delete step" })}>
                              <button
                                type="button"
                                aria-label={t("elearnDeleteStep", { defaultValue: "Delete step" })}
                                onClick={() => handleDeleteLesson(ls.id)}
                                className="text-muted hover:text-danger"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </ActionTooltip>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step Editor */}
            <form onSubmit={handleSaveLesson} className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-8">
              <div className="flex items-center justify-between border-b border-md-outline-variant pb-3">
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                  <BookOpen className="h-4 w-4 text-primary" />
                  <span>{editingLessonId ? t("editStep", { defaultValue: "Edit Step" }) : t("createStep", { defaultValue: "Create New Step" })}</span>
                </h3>
                <ActionButton type="submit" loading={savingLesson} data-label="save-course-step-btn">
                  <Save className="h-3.5 w-3.5" />
                  <span>{editingLessonId ? t("saveStep", { defaultValue: "Update Step" }) : t("addStep", { defaultValue: "Save New Step" })}</span>
                </ActionButton>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-foreground">
                    {t("stepTitle", { defaultValue: "Step Title" })}
                  </label>
                  <input
                    type="text"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder={t("stepTitlePlaceholder", { defaultValue: "e.g. Lesson 1: Newton's Second Law" })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    {t("section", { defaultValue: "Section" })}
                  </label>
                  <select
                    value={lessonForm.section_id}
                    onChange={(e) => setLessonForm((p) => ({ ...p, section_id: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="">{t("unassigned", { defaultValue: "None" })}</option>
                    {(course?.sections || []).map((s) => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    {t("stepType", { defaultValue: "Content Type" })}
                  </label>
                  <select
                    value={lessonForm.content_type}
                    onChange={(e) => setLessonForm((p) => ({ ...p, content_type: e.target.value }))}
                    data-label="step-content-type-select"
                    className={inputClass}
                  >
                    <option value="markdown">{t("typeMarkdownReading", { defaultValue: "Reading (Markdown + Images)" })}</option>
                    <option value="slides">{t("typeSlidesPptx", { defaultValue: "PowerPoint / Slides (.pptx)" })}</option>
                    <option value="video">{t("typeVideoUpload", { defaultValue: "Video Upload (206 Streaming)" })}</option>
                    <option value="stream">{t("typeExternalStream", { defaultValue: "External Stream URL" })}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    {t("durationSeconds", { defaultValue: "Duration (Seconds)" })}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={lessonForm.duration_seconds}
                    onChange={(e) => setLessonForm((p) => ({ ...p, duration_seconds: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={lessonForm.is_preview}
                    onChange={(e) => setLessonForm((p) => ({ ...p, is_preview: e.target.checked }))}
                    className="accent-primary"
                  />
                  <span>{t("freePreviewStep", { defaultValue: "Allow free preview" })}</span>
                </label>
              </div>

              {/* Type-specific studio */}
              {lessonForm.content_type === "markdown" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {[
                        ["H2", "\n## Section Heading\n"],
                        ["Bold", "**bold**"],
                        ["Table", "\n| Column | Value |\n| --- | --- |\n| Item | Detail |\n"],
                        ["Quote", "\n> Key takeaway here\n"],
                        ["Code", "\n```js\nconsole.log('Niro E-Learn');\n```\n"],
                      ].map(([label, snippet]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setLessonForm((p) => ({ ...p, content_md: `${p.content_md || ""}${snippet}` }))}
                          className="rounded-lg border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1 font-medium text-foreground hover:bg-md-surface-high"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-md-primary-container px-3 py-1 text-xs font-semibold text-md-on-primary-container">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{t("insertImage", { defaultValue: "Upload Image" })}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleUploadMdImage} />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <textarea
                      rows={12}
                      value={lessonForm.content_md}
                      onChange={(e) => setLessonForm((p) => ({ ...p, content_md: e.target.value }))}
                      data-label="lesson-markdown-editor"
                      className="w-full rounded-2xl border border-md-outline-variant bg-md-surface-low p-3.5 font-mono text-xs leading-relaxed text-foreground focus:border-primary focus:outline-none"
                    />
                    <div
                      data-label="lesson-markdown-preview"
                      className="max-h-72 overflow-y-auto rounded-2xl border border-md-outline-variant bg-md-surface-low p-4"
                      dangerouslySetInnerHTML={{ __html: renderMarkdownToHtml(lessonForm.content_md) }}
                    />
                  </div>
                </div>
              )}

              {lessonForm.content_type === "slides" && (
                <div className="space-y-4">
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-md-outline-variant bg-md-surface-low p-5 text-center hover:border-primary">
                    <Upload className="h-6 w-6 text-primary" />
                    <span className="text-xs font-semibold text-foreground">
                      {lessonFile ? lessonFile.name : t("elearnUploadPptxHint", { defaultValue: "Upload PowerPoint (.pptx), PDF, or Slide Image (auto-parsed on server)" })}
                    </span>
                    <input
                      type="file"
                      accept=".pptx,.pdf,image/*"
                      className="hidden"
                      onChange={(e) => setLessonFile(e.target.files?.[0] || null)}
                    />
                  </label>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">
                      {t("slidesList", { defaultValue: "Slides Deck" })} ({lessonForm.slides_json?.length || 0})
                    </span>
                    <ActionButton
                      size="xs"
                      variant="secondary"
                      onClick={() =>
                        setLessonForm((p) => ({
                          ...p,
                          slides_json: [
                            ...(p.slides_json || []),
                            {
                              index: (p.slides_json?.length || 0) + 1,
                              type: "slide",
                              title: `Slide ${(p.slides_json?.length || 0) + 1}`,
                              bullets: ["Point 1"],
                              notes: "",
                              images: [],
                            },
                          ],
                        }))
                      }
                    >
                      <Plus className="h-3 w-3" />
                      <span>{t("addSlide", { defaultValue: "Add Slide" })}</span>
                    </ActionButton>
                  </div>

                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {(lessonForm.slides_json || []).map((sl, sIdx) => (
                      <div key={sIdx} className="space-y-2 rounded-xl border border-md-outline-variant bg-md-surface-low p-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-primary">#{sIdx + 1}</span>
                          <input
                            type="text"
                            value={sl.title || ""}
                            onChange={(e) =>
                              setLessonForm((p) => ({
                                ...p,
                                slides_json: p.slides_json.map((x, i) => (i === sIdx ? { ...x, title: e.target.value } : x)),
                              }))
                            }
                            className="flex-1 rounded-lg border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={(sl.bullets || []).join("\n")}
                          placeholder="One bullet per line"
                          onChange={(e) =>
                            setLessonForm((p) => ({
                              ...p,
                              slides_json: p.slides_json.map((x, i) =>
                                i === sIdx ? { ...x, bullets: e.target.value.split("\n") } : x
                              ),
                            }))
                          }
                          className="w-full rounded-lg border border-md-outline-variant bg-md-surface-lowest p-2"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(lessonForm.content_type === "video" || lessonForm.content_type === "stream") && (
                <div className="space-y-4">
                  {lessonForm.content_type === "video" ? (
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-md-outline-variant bg-md-surface-low p-6 text-center hover:border-primary">
                      <Video className="h-7 w-7 text-primary" />
                      <span className="text-xs font-semibold text-foreground">
                        {lessonFile ? lessonFile.name : t("elearnUploadVideoHint", { defaultValue: "Upload MP4 / WebM video (streamed with HTTP 206 resume)" })}
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        className="hidden"
                        onChange={(e) => setLessonFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  ) : null}

                  <div>
                    <label className="block text-xs font-medium text-foreground">
                      {t("streamUrl", { defaultValue: "Stream / Video Embed URL (Optional)" })}
                    </label>
                    <input
                      type="url"
                      value={lessonForm.stream_url}
                      onChange={(e) => setLessonForm((p) => ({ ...p, stream_url: e.target.value }))}
                      placeholder="https://..."
                      className={inputClass}
                    />
                  </div>

                  {savingLesson && uploadPct > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-primary">
                        <span>{t("uploading", { defaultValue: "Uploading..." })}</span>
                        <span>{uploadPct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-md-surface-container">
                        <div className="h-full bg-primary transition-all" style={{ width: `${uploadPct}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}

export default CourseBuilder;
