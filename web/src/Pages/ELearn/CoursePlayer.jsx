import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  PanelRightClose,
  PanelRightOpen,
  Presentation,
  Video,
} from "lucide-react";
import { extractApiErrors } from "@/config/axios.js";
import {
  buildLessonStreamUrl,
  getCourse,
  resolveELearnAssetUrl,
  updateLessonProgress,
} from "@/services/elearn.js";
import { notifySuccess } from "@/utils/feedback.js";
import { ActionButton } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { StatusBadge } from "@/Components/UI/Primitives";
import { renderMarkdownToHtml } from "./utils/markdownRenderer.js";

function formatClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec || 0)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function buildOrderedCourseLessons(course) {
  if (!course) return [];
  const bySections = (course.sections || []).flatMap((s) => s.lessons || []);
  const sectionedIds = new Set(bySections.map((l) => l.id));
  const unassigned = (course.lessons || []).filter((l) => !l.section_id || !sectionedIds.has(l.id));
  return [...bySections, ...unassigned];
}

function toEmbedVideoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/\.(mp4|webm|ogg|mov|m3u8)(\?|$)/i.test(trimmed) || trimmed.startsWith("blob:")) {
    return null;
  }
  const ytMatch = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  if (/dailymotion\.com|loom\.com|embed|player\./i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function CoursePlayer() {
  const { courseId } = useParams();
  const { t } = useTranslation();

  const [course, setCourse] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [progressMap, setProgressMap] = useState({});
  const [currentLessonId, setCurrentLessonId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );
  const [slideIdx, setSlideIdx] = useState(0);
  const [resumedBanner, setResumedBanner] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const videoRef = useRef(null);
  const lastPostRef = useRef(0);

  const loadCourse = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getCourse(courseId);
      const c = res?.course;
      setCourse(c);
      setEnrollment(c?.my_enrollment || null);
      setProgressMap(c?.lesson_progress || {});

      const ordered = buildOrderedCourseLessons(c);
      const initialLesson =
        ordered.find((l) => l.id === c?.my_enrollment?.last_lesson_id) ||
        ordered[0] ||
        null;
      if (initialLesson) {
        setCurrentLessonId(initialLesson.id);
        const savedProg = c?.lesson_progress?.[initialLesson.id];
        if (savedProg?.current_slide) setSlideIdx(savedProg.current_slide);
      }
    } catch (err) {
      setError(extractApiErrors(err).message);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  const orderedLessons = useMemo(() => buildOrderedCourseLessons(course), [course]);

  const sidebarSections = useMemo(() => {
    if (!course) return [];
    const sections = course.sections || [];
    const sectionedIds = new Set(sections.flatMap((s) => (s.lessons || []).map((l) => l.id)));
    const unassigned = (course.lessons || []).filter((l) => !l.section_id || !sectionedIds.has(l.id));
    if (sections.length === 0) {
      return [{ id: "all", title: t("lessons", { defaultValue: "Lessons" }), lessons: orderedLessons }];
    }
    return unassigned.length > 0
      ? [...sections, { id: "__unassigned__", title: t("elearnUnassignedSteps", { defaultValue: "Unassigned Steps" }), lessons: unassigned }]
      : sections;
  }, [course, orderedLessons, t]);

  const currentLesson = useMemo(
    () => orderedLessons.find((l) => l.id === currentLessonId) || orderedLessons[0] || null,
    [currentLessonId, orderedLessons]
  );

  const currentProg = currentLesson ? progressMap[currentLesson.id] : null;
  const isEnrolled = Boolean(enrollment);

  const selectLesson = (lesson) => {
    setCurrentLessonId(lesson.id);
    const saved = progressMap[lesson.id];
    setSlideIdx(Number(saved?.current_slide || 0));
    setResumedBanner("");
    lastPostRef.current = 0;
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const postProgress = useCallback(
    async (lessonId, payload) => {
      if (!isEnrolled || !lessonId) return;
      try {
        const res = await updateLessonProgress(lessonId, payload);
        if (res?.lesson_progress) {
          setProgressMap((prev) => ({ ...prev, [lessonId]: res.lesson_progress }));
        }
        if (res?.course_progress_percent !== undefined) {
          setEnrollment((prev) =>
            prev
              ? {
                  ...prev,
                  progress_percent: res.course_progress_percent,
                  last_lesson_id: res.last_lesson_id || lessonId,
                }
              : prev
          );
        }
      } catch {
        // quiet heartbeat failure
      }
    },
    [isEnrolled]
  );

  const handleVideoLoadedMetadata = (e) => {
    const savedTime = Number(currentProg?.last_position_seconds || 0);
    const pct = Number(currentProg?.progress_percent || 0);
    if (savedTime > 2 && pct < 98) {
      e.currentTarget.currentTime = savedTime;
      setResumedBanner(
        t("elearnResumedAt", {
          time: formatClock(savedTime),
          defaultValue: `Resumed at ${formatClock(savedTime)}`,
        })
      );
    }
  };

  const handleVideoTimeUpdate = (e) => {
    if (!currentLesson || !isEnrolled) return;
    const now = Date.now();
    if (now - lastPostRef.current < 5000) return;
    const video = e.currentTarget;
    if (video.paused || !video.duration || !isFinite(video.duration)) return;
    lastPostRef.current = now;
    postProgress(currentLesson.id, {
      last_position_seconds: Math.round(video.currentTime),
      duration_seconds: Math.round(video.duration),
    });
  };

  const handleVideoEnded = (e) => {
    if (!currentLesson || !isEnrolled) return;
    const dur = Math.round(e.currentTarget.duration || currentLesson.duration_seconds || 1);
    postProgress(currentLesson.id, {
      last_position_seconds: dur,
      duration_seconds: dur,
      mark_completed: true,
    });
  };

  const markCurrentComplete = async () => {
    if (!currentLesson) return;
    if (isEnrolled) {
      await postProgress(currentLesson.id, { mark_completed: true });
      notifySuccess(t("elearnStepCompleted", { defaultValue: "Step marked complete." }));
    }
    const idx = orderedLessons.findIndex((l) => l.id === currentLesson.id);
    if (idx >= 0 && idx + 1 < orderedLessons.length) {
      selectLesson(orderedLessons[idx + 1]);
    }
  };

  const handleSlideMove = (nextIdx) => {
    const slides = currentLesson?.slides_json || [];
    const clamped = Math.max(0, Math.min(slides.length - 1, nextIdx));
    setSlideIdx(clamped);
    if (currentLesson && isEnrolled) {
      postProgress(currentLesson.id, {
        current_slide: clamped,
        total_slides: slides.length,
        mark_completed: clamped === slides.length - 1,
      });
    }
  };

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-canvas text-sm text-muted">
        {t("loading", { defaultValue: "Loading course player..." })}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-canvas p-6">
        <div className="rounded-2xl border border-danger/30 bg-danger/10 p-5 text-sm text-danger">{error}</div>
        <Link to="/elearn/courses" className="rounded-full bg-primary px-5 py-2 text-xs font-semibold text-on-primary">
          {t("back", { defaultValue: "Back" })}
        </Link>
      </div>
    );
  }

  const slides = Array.isArray(currentLesson?.slides_json) ? currentLesson.slides_json : [];
  const activeSlide = slides[slideIdx] || slides[0] || null;
  const overallProgress = Math.round(Number(enrollment?.progress_percent || 0));

  return (
    <div data-label="elearn-course-player" className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-foreground">
      {/* Top Player Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-lowest px-4">
        <div className="flex min-w-0 items-center gap-3">
          <ActionTooltip label={t("backToCourses", { defaultValue: "Back to Courses" })}>
            <Link
              to="/elearn/courses"
              aria-label={t("backToCourses", { defaultValue: "Back to Courses" })}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-foreground hover:bg-md-surface-high"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </ActionTooltip>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold text-foreground">{course?.title}</div>
            {currentLesson && (
              <div className="truncate text-xs text-muted">{currentLesson.title}</div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {resumedBanner && (
            <span className="hidden items-center gap-1 rounded-full bg-md-primary-container px-3 py-1 text-xs font-medium text-md-on-primary-container sm:inline-flex">
              <Clock className="h-3 w-3" />
              <span>{resumedBanner}</span>
            </span>
          )}
          {isEnrolled && (
            <div className="hidden items-center gap-2 sm:flex">
              <div className="h-2 w-28 overflow-hidden rounded-full bg-md-surface-container">
                <div className="h-full bg-primary transition-all" style={{ width: `${overallProgress}%` }} />
              </div>
              <span className="font-mono-num text-xs font-bold text-primary">{overallProgress}%</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            data-label="course-player-sidebar-toggle"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3 text-xs font-medium hover:bg-md-surface-high"
          >
            {sidebarOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{t("curriculum", { defaultValue: "Curriculum" })}</span>
          </button>
        </div>
      </header>

      {/* Main Content + Curriculum Sidebar */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {!currentLesson ? (
            <div className="py-12 text-center text-sm text-muted">
              {t("elearnNoLessonsYet", { defaultValue: "No lessons added to this course yet." })}
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-5">
              {/* Video / Stream Step */}
              {(currentLesson.content_type === "video" || currentLesson.content_type === "stream") && (() => {
                const embedUrl = !currentLesson.media_path ? toEmbedVideoUrl(currentLesson.stream_url) : null;
                return (
                  <div className="overflow-hidden rounded-[24px] border border-md-outline-variant bg-black">
                    {currentLesson.media_path ? (
                      <video
                        key={currentLesson.id}
                        ref={videoRef}
                        src={buildLessonStreamUrl(currentLesson.id)}
                        onLoadedMetadata={handleVideoLoadedMetadata}
                        onTimeUpdate={handleVideoTimeUpdate}
                        onEnded={handleVideoEnded}
                        controls
                        preload="metadata"
                        data-label="course-video-player"
                        className="max-h-[65vh] w-full object-contain"
                      />
                    ) : embedUrl ? (
                      <iframe
                        key={currentLesson.id}
                        src={embedUrl}
                        title={currentLesson.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        data-label="course-stream-embed"
                        className="aspect-video w-full border-0"
                      />
                    ) : currentLesson.stream_url ? (
                      <video
                        key={currentLesson.id}
                        ref={videoRef}
                        src={currentLesson.stream_url}
                        onLoadedMetadata={handleVideoLoadedMetadata}
                        onTimeUpdate={handleVideoTimeUpdate}
                        onEnded={handleVideoEnded}
                        controls
                        data-label="course-video-player"
                        className="max-h-[65vh] w-full object-contain"
                      />
                    ) : (
                      <div className="py-16 text-center text-sm text-slate-400">
                        {t("noVideoAttached", { defaultValue: "No video attached to this step yet." })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* PowerPoint / Slides Deck Step */}
              {currentLesson.content_type === "slides" && (
                <div data-label="course-slides-viewer" className="space-y-4">
                  {activeSlide?.type === "pdf" ? (
                    <iframe
                      src={resolveELearnAssetUrl(activeSlide.file_url)}
                      title={activeSlide.title}
                      className="h-[68vh] w-full rounded-[24px] border border-md-outline-variant bg-white"
                    />
                  ) : activeSlide ? (
                    <div className="rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-6 shadow-sm sm:p-10">
                      <div className="flex items-center justify-between gap-2 border-b border-md-outline-variant pb-4">
                        <StatusBadge tone="primary">
                          Slide {slideIdx + 1} / {slides.length}
                        </StatusBadge>
                        {currentLesson.media_path && (
                          <a
                            href={resolveELearnAssetUrl(`/storage/${currentLesson.media_path}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{t("downloadDeck", { defaultValue: "Download Deck" })}</span>
                          </a>
                        )}
                      </div>

                      <div className="mt-6 space-y-5">
                        <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                          {activeSlide.title}
                        </h2>
                        {Array.isArray(activeSlide.bullets) && activeSlide.bullets.length > 0 && (
                          <ul className="space-y-2.5 text-base leading-relaxed text-foreground">
                            {activeSlide.bullets.map((b, bIdx) => (
                              <li key={bIdx} className="ms-5 list-disc">{b}</li>
                            ))}
                          </ul>
                        )}
                        {Array.isArray(activeSlide.images) && activeSlide.images.length > 0 && (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {activeSlide.images.map((imgUrl, iIdx) => (
                              <img
                                key={iIdx}
                                src={resolveELearnAssetUrl(imgUrl)}
                                alt=""
                                className="max-h-72 w-full rounded-2xl border border-md-outline-variant object-contain bg-canvas"
                              />
                            ))}
                          </div>
                        )}
                        {activeSlide.notes && (
                          <div className="rounded-2xl border border-md-outline-variant bg-md-surface-low p-4 text-xs text-muted">
                            <strong>{t("speakerNotes", { defaultValue: "Speaker Notes" })}: </strong>
                            {activeSlide.notes}
                          </div>
                        )}
                      </div>

                      <div className="mt-8 flex items-center justify-between border-t border-md-outline-variant pt-4">
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          disabled={slideIdx <= 0}
                          onClick={() => handleSlideMove(slideIdx - 1)}
                        >
                          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                          <span>{t("previous", { defaultValue: "Previous" })}</span>
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          disabled={slideIdx >= slides.length - 1}
                          onClick={() => handleSlideMove(slideIdx + 1)}
                        >
                          <span>{t("next", { defaultValue: "Next Slide" })}</span>
                          <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                        </ActionButton>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-md-outline-variant p-8 text-center text-sm text-muted">
                      {t("noSlidesAvailable", { defaultValue: "No slides in this step." })}
                    </div>
                  )}
                </div>
              )}

              {/* Markdown + Images Reader */}
              {currentLesson.content_type === "markdown" && (
                <div
                  data-label="course-markdown-viewer"
                  className="rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-6 sm:p-8"
                  dangerouslySetInnerHTML={{
                    __html:
                      renderMarkdownToHtml(currentLesson.content_md) ||
                      `<p class="text-sm text-muted">${t("noNotesYet", { defaultValue: "No reading content yet." })}</p>`,
                  }}
                />
              )}

              {/* Lesson Footer & Next Step CTA */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-md-outline-variant bg-md-surface-low p-4">
                <div>
                  <h3 className="font-display text-base font-bold text-foreground">{currentLesson.title}</h3>
                  {currentLesson.description && (
                    <p className="mt-0.5 text-xs text-muted">{currentLesson.description}</p>
                  )}
                </div>
                <ActionButton onClick={markCurrentComplete} data-label="course-complete-next-btn">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t("completeAndContinue", { defaultValue: "Complete & Next Step" })}</span>
                </ActionButton>
              </div>
            </div>
          )}
        </main>

        {/* Curriculum Sidebar */}
        {sidebarOpen && (
          <>
            <div
              onClick={() => setSidebarOpen(false)}
              className="absolute inset-0 z-20 bg-black/40 md:hidden"
              aria-hidden="true"
            />
            <aside
              data-label="course-player-sidebar"
              className="absolute inset-y-0 end-0 z-30 flex w-80 max-w-[85vw] shrink-0 flex-col border-s border-md-outline-variant bg-md-surface-low shadow-2xl md:static md:inset-auto md:z-auto md:shadow-none"
            >
              <div className="border-b border-md-outline-variant px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted">
                {t("courseContent", { defaultValue: "Course Content" })} ({orderedLessons.length})
              </div>
              <div className="flex-1 divide-y divide-md-outline-variant overflow-y-auto">
                {sidebarSections.map((sec) => (
                  <div key={sec.id}>
                    <div className="bg-md-surface-container/60 px-4 py-2 text-xs font-bold text-foreground">
                      {sec.title}
                    </div>
                    <div>
                      {(sec.lessons || []).map((ls) => {
                        const active = ls.id === currentLesson?.id;
                        const prog = progressMap[ls.id];
                        const done = Boolean(prog?.completed_at || Number(prog?.progress_percent) >= 100);
                        return (
                          <button
                            key={ls.id}
                            type="button"
                            onClick={() => selectLesson(ls)}
                            className={`flex w-full items-start gap-2.5 border-b border-md-outline-variant/50 px-4 py-3 text-start text-xs transition-colors ${
                              active ? "bg-md-primary-container/50 font-semibold text-foreground" : "hover:bg-md-surface-high"
                            }`}
                          >
                            <span className="mt-0.5 shrink-0">
                              {done ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              ) : ls.content_type === "slides" ? (
                                <Presentation className="h-4 w-4 text-amber-600" />
                              ) : ls.content_type === "video" || ls.content_type === "stream" ? (
                                <Video className="h-4 w-4 text-primary" />
                              ) : (
                                <FileText className="h-4 w-4 text-muted" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate">{ls.title}</div>
                              <div className="mt-0.5 text-[11px] text-muted">
                                {ls.content_type}
                                {ls.duration_seconds > 0 ? ` · ${formatClock(ls.duration_seconds)}` : ""}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

export default CoursePlayer;
