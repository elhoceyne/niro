import React, { useCallback, useEffect, useState } from "react";
import moment from "moment";
import * as landingPagesService from "@/services/landingPages.js";
import { ActionButton, FormErrorBanner, InlineSpinner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { notifyError } from "@/utils/feedback.js";

export function RevisionsPanel({
  pageId,
  initialRevisions = [],
  pastSnapshots = [],
  futureSnapshots = [],
  onUndo,
  onRedo,
  onRestoreRevision,
  restoreAction,
  restoringId,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState("revisions");
  const [revisions, setRevisions] = useState(initialRevisions);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setRevisions(initialRevisions);
  }, [initialRevisions]);

  const loadRevisions = useCallback(async () => {
    if (!pageId) return;
    setIsLoading(true);
    setError("");
    try {
      const data = await landingPagesService.fetchRevisions(pageId);
      setRevisions(Array.isArray(data) ? data : data?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load revisions");
    } finally {
      setIsLoading(false);
    }
  }, [pageId]);

  useEffect(() => {
    if (activeTab === "revisions" && pageId) {
      loadRevisions();
    }
  }, [activeTab, pageId, loadRevisions]);

  const handleRestore = async (rev) => {
    try {
      if (restoreAction) {
        const res = await restoreAction(pageId, rev.id);
        if (res?.success && res.data) {
          onRestoreRevision?.(res.data);
          loadRevisions();
        }
      } else {
        const updatedPage = await landingPagesService.restoreRevision(pageId, rev.id);
        onRestoreRevision?.(updatedPage);
        loadRevisions();
      }
    } catch (err) {
      notifyError(err?.response?.data?.message || "Failed to restore revision");
    }
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-s border-[#2d313d] bg-[#1e2128] text-slate-200 select-none">
      <div className="flex items-center justify-between border-b border-[#2d313d] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-clock-rotate-left text-xs text-indigo-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-100">History</span>
        </div>
        {onClose && (
          <IconButton
            size="sm"
            tone="neutral"
            onClick={onClose}
            aria-label="Close History"
            title="Close History"
            className="border-transparent! bg-transparent! text-slate-400! hover:border-[#353945]! hover:bg-[#2c303b]! hover:text-slate-100!"
          >
            <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
          </IconButton>
        )}
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="History mode"
        className="grid grid-cols-2 border-b border-[#2d313d] bg-[#16181e]"
      >
        {[
          { id: "history", label: "Actions" },
          { id: "revisions", label: "Revisions" },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <ActionButton
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              variant="ghost"
              size="sm"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-none! border-0! border-b-2! font-semibold transition-colors ${
                isActive
                  ? "border-indigo-500! bg-[#1e2128]! text-white!"
                  : "border-transparent! bg-transparent! text-slate-400! hover:bg-[#222630]! hover:text-slate-200!"
              }`}
            >
              {tab.label}
            </ActionButton>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === "history" ? (
          <div className="space-y-2">
            <div className="mb-2 flex items-center justify-between gap-2">
              <ActionButton
                variant="secondary"
                size="sm"
                disabled={pastSnapshots.length === 0}
                onClick={onUndo}
                className="flex-1 border-[#353945]! bg-[#262932]! text-[11px]! text-slate-200! hover:bg-[#2d313d]!"
              >
                <i className="fa-solid fa-rotate-left" aria-hidden="true" />
                <span>Undo ({pastSnapshots.length})</span>
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                disabled={futureSnapshots.length === 0}
                onClick={onRedo}
                className="flex-1 border-[#353945]! bg-[#262932]! text-[11px]! text-slate-200! hover:bg-[#2d313d]!"
              >
                <i className="fa-solid fa-rotate-right" aria-hidden="true" />
                <span>Redo ({futureSnapshots.length})</span>
              </ActionButton>
            </div>

            {pastSnapshots.length === 0 && futureSnapshots.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No local edits recorded yet.
              </p>
            ) : (
              <div className="space-y-1">
                {futureSnapshots.map((snap, fIdx) => (
                  <ActionButton
                    key={`future-${fIdx}`}
                    variant="secondary"
                    size="sm"
                    onClick={onRedo}
                    className="w-full justify-between! border-[#2d313d]! bg-[#16181e]! px-2.5! text-start text-xs font-normal! text-slate-400! hover:bg-[#262932]! hover:text-slate-200!"
                  >
                    <span>Redo Step #{fIdx + 1}</span>
                    <span className="text-[10px]">
                      {snap?.sections?.length ?? 0} sec
                    </span>
                  </ActionButton>
                ))}
                <div className="flex items-center justify-between rounded border border-indigo-500 bg-indigo-600/20 px-2.5 py-2 text-xs text-indigo-200">
                  <span className="font-semibold">Current State</span>
                  <span className="text-[10px]">Active</span>
                </div>
                {[...pastSnapshots].reverse().map((snap, pIdx) => (
                  <ActionButton
                    key={`past-${pIdx}`}
                    variant="secondary"
                    size="sm"
                    onClick={onUndo}
                    className="w-full justify-between! border-[#2d313d]! bg-[#262932]! px-2.5! text-start text-xs font-normal! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
                  >
                    <span>Undo Snapshot #{pastSnapshots.length - pIdx}</span>
                    <span className="text-[10px] text-slate-400">
                      {snap?.sections?.length ?? 0} sec
                    </span>
                  </ActionButton>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Server snapshots ({revisions.length})
              </span>
              <ActionButton
                variant="ghost"
                size="xs"
                onClick={loadRevisions}
                loading={isLoading}
                className="h-auto! border-0! px-1.5! py-1! text-[11px]! text-indigo-400! hover:bg-indigo-500/10! hover:text-indigo-300!"
              >
                <i className="fa-solid fa-arrows-rotate text-[10px]" aria-hidden="true" />
                <span>Refresh</span>
              </ActionButton>
            </div>

            {error && <FormErrorBanner message={error} />}

            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
                <InlineSpinner className="h-4 w-4 text-indigo-400" />
                <span>Loading revisions...</span>
              </div>
            ) : revisions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No saved revisions yet.
              </p>
            ) : (
              <div className="space-y-2">
                {revisions.map((rev, idx) => {
                  const authorName = rev.creator
                    ? `${rev.creator.firstname || ""} ${rev.creator.lastname || ""}`.trim() ||
                      rev.creator.email
                    : "System";
                  const isRestoring = restoringId === rev.id;

                  return (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-[#353945] bg-[#262932] p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-100">
                            {rev.label || (idx === 0 ? "Latest Snapshot" : `Revision`)}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-slate-400">
                            <span>{authorName}</span>
                            {rev.created_at ? (
                              <span>{moment(rev.created_at).fromNow()}</span>
                            ) : null}
                          </div>
                        </div>
                        <ActionButton
                          variant="secondary"
                          size="xs"
                          loading={isRestoring}
                          onClick={() => handleRestore(rev)}
                          className="shrink-0 border-[#3d4251] bg-[#1e2128] text-slate-100 hover:border-indigo-500 hover:bg-indigo-600/20"
                        >
                          Restore
                        </ActionButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

export default RevisionsPanel;
