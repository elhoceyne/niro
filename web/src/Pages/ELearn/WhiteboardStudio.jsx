import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ArrowUpRight,
  Circle,
  Copy,
  Diamond,
  Download,
  Eraser,
  Hand,
  Highlighter,
  ImagePlus,
  Lock,
  Minus,
  MousePointer2,
  Pen,
  Redo2,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Users,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import useEcho from "@/config/echo.js";
import { extractApiErrors } from "@/config/axios.js";
import {
  getWhiteboard,
  pollWhiteboardSync,
  resolveELearnAssetUrl,
  sendWhiteboardCursor,
  syncWhiteboardElements,
  updateWhiteboard,
  uploadWhiteboardAsset,
} from "@/services/elearn.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import {
  createHistoryStack,
  exportElementsToSvg,
  generateUuid,
  getElementBounds,
  hitTestElement,
  screenToWorld,
  simplifyPoints,
} from "./utils/whiteboardEngine.js";

const COLORS = [
  "#1d4ed8",
  "#0f172a",
  "#dc2626",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#fef08a",
  "#ffffff",
];

const TOOLS = [
  { id: "select", icon: MousePointer2, labelKey: "wbToolSelect", label: "Select" },
  { id: "hand", icon: Hand, labelKey: "wbToolHand", label: "Pan" },
  { id: "pen", icon: Pen, labelKey: "wbToolPen", label: "Pen" },
  { id: "highlighter", icon: Highlighter, labelKey: "wbToolHighlighter", label: "Highlighter" },
  { id: "rect", icon: Square, labelKey: "wbToolRect", label: "Rectangle" },
  { id: "ellipse", icon: Circle, labelKey: "wbToolEllipse", label: "Circle" },
  { id: "diamond", icon: Diamond, labelKey: "wbToolDiamond", label: "Diamond" },
  { id: "arrow", icon: ArrowUpRight, labelKey: "wbToolArrow", label: "Arrow" },
  { id: "line", icon: Minus, labelKey: "wbToolLine", label: "Line" },
  { id: "sticky", icon: StickyNote, labelKey: "wbToolSticky", label: "Sticky Note" },
  { id: "text", icon: Type, labelKey: "wbToolText", label: "Text" },
  { id: "eraser", icon: Eraser, labelKey: "wbToolEraser", label: "Eraser" },
];

export function WhiteboardStudio({ embeddedBoardId = null, onCloseEmbedded = null }) {
  const { id: routeId } = useParams();
  const boardId = embeddedBoardId || routeId;
  const navigate = useNavigate();
  const { t } = useTranslation();
  const user = useAtomValue(userAtom);
  const myId = String(user?.id || window.localStorage.getItem("user_id") || "me");
  const myName =
    [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim() ||
    user?.email ||
    "Participant";
  const echo = useEcho();

  const [board, setBoard] = useState(null);
  const [elements, setElements] = useState([]);
  const [version, setVersion] = useState(1);
  const [cursors, setCursors] = useState({});
  const [onlineMembers, setOnlineMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [tool, setTool] = useState("pen");
  const [strokeColor, setStrokeColor] = useState("#1d4ed8");
  const [fillColor, setFillColor] = useState("transparent");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [viewport, setViewport] = useState({ panX: 0, panY: 0, zoom: 1 });
  const [selectedId, setSelectedId] = useState(null);
  const [draftElement, setDraftElement] = useState(null);
  const [editingTextId, setEditingTextId] = useState(null);
  const [editingTextValue, setEditingTextValue] = useState("");

  const svgRef = useRef(null);
  const channelRef = useRef(null);
  const historyRef = useRef(createHistoryStack(40));
  const interactionRef = useRef(null);
  const lastCursorSentRef = useRef(0);
  const elementsRef = useRef([]);
  const versionRef = useRef(1);

  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);
  useEffect(() => {
    versionRef.current = version;
  }, [version]);

  const canEdit = Boolean(board?.can_edit);
  const isHost = Boolean(board?.is_host);

  const loadInitial = useCallback(async () => {
    if (!boardId) return;
    setLoading(true);
    setError("");
    try {
      const res = await getWhiteboard(boardId);
      setBoard(res.whiteboard);
      setElements((res.whiteboard?.elements || []).filter((e) => !e.is_deleted));
      setVersion(Number(res.whiteboard?.version || 1));
      const initialCursors = {};
      for (const c of res.cursors || []) {
        if (String(c.user_id) !== myId) initialCursors[c.user_id] = c;
      }
      setCursors(initialCursors);
    } catch (err) {
      setError(extractApiErrors(err).message);
    } finally {
      setLoading(false);
    }
  }, [boardId, myId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // Apply remote element updates cleanly
  const mergeUpsertedAndDeleted = useCallback((upserted = [], deletedIds = [], nextVer = null) => {
    setElements((prev) => {
      const map = new Map(prev.map((e) => [e.id, e]));
      for (const delId of deletedIds) {
        map.delete(delId);
      }
      for (const item of upserted) {
        if (item.is_deleted) map.delete(item.id);
        else map.set(item.id, item);
      }
      return Array.from(map.values()).sort((a, b) => (a.z_index || 0) - (b.z_index || 0));
    });
    if (nextVer && nextVer > versionRef.current) {
      setVersion(nextVer);
    }
  }, []);

  // Reverb presence channel + live cursor tracking + delta sync fallback
  useEffect(() => {
    if (!boardId) return undefined;
    let active = true;

    if (echo) {
      const ch = echo.join(`elearn.whiteboard.${boardId}`);
      channelRef.current = ch;

      ch.here((users) => {
        if (active) setOnlineMembers(users || []);
      })
        .joining((member) => {
          if (!active) return;
          setOnlineMembers((prev) => [...prev.filter((u) => u.id !== member.id), member]);
        })
        .leaving((member) => {
          if (!active) return;
          setOnlineMembers((prev) => prev.filter((u) => u.id !== member.id));
          setCursors((prev) => {
            const next = { ...prev };
            delete next[member.id];
            return next;
          });
        })
        .listen(".elements.updated", (evt) => {
          if (!active || String(evt.actor_id) === myId) return;
          mergeUpsertedAndDeleted(evt.upserted || [], evt.deleted_ids || [], evt.version);
        })
        .listenForWhisper("cursor", (payload) => {
          if (!active || !payload?.user_id || String(payload.user_id) === myId) return;
          const nowSec = Date.now() / 1000;
          setCursors((prev) => ({
            ...prev,
            [payload.user_id]: { ...payload, updated_at: nowSec, _whisperAt: nowSec },
          }));
        });
    }

    // Lightweight periodic delta + cursor fallback (works smoothly even without WS)
    const intervalId = setInterval(async () => {
      if (!active) return;
      try {
        const res = await pollWhiteboardSync(boardId, versionRef.current);
        if (!active) return;
        if (res.version > versionRef.current && Array.isArray(res.changes)) {
          const upserts = res.changes.filter((c) => !c.is_deleted);
          const dels = res.changes.filter((c) => c.is_deleted).map((c) => c.id);
          mergeUpsertedAndDeleted(upserts, dels, res.version);
        }
        setBoard((prev) =>
          prev ? { ...prev, is_locked: Boolean(res.is_locked), can_edit: Boolean(res.can_edit) } : prev
        );
        if (Array.isArray(res.cursors)) {
          const nowSec = Date.now() / 1000;
          setCursors((prev) => {
            const next = {};
            for (const c of res.cursors) {
              if (String(c.user_id) !== myId) next[c.user_id] = c;
            }
            for (const [uid, prevCursor] of Object.entries(prev)) {
              if (!next[uid] && prevCursor?._whisperAt && nowSec - prevCursor._whisperAt <= 5) {
                next[uid] = prevCursor;
              }
            }
            return next;
          });
        }
      } catch {
        // silent background poll
      }
    }, 2500);

    return () => {
      active = false;
      clearInterval(intervalId);
      if (echo && channelRef.current) {
        echo.leave(`elearn.whiteboard.${boardId}`);
        channelRef.current = null;
      }
    };
  }, [boardId, echo, mergeUpsertedAndDeleted, myId]);

  const commitChanges = useCallback(
    async (upserts = [], deletedIds = [], clearAll = false) => {
      if (!boardId) return;
      try {
        const res = await syncWhiteboardElements(boardId, {
          upserts,
          deleted_ids: deletedIds,
          clear_all: clearAll,
        });
        if (res?.version) setVersion(res.version);
      } catch (err) {
        notifyError(extractApiErrors(err).message);
      }
    },
    [boardId]
  );

  const emitCursor = useCallback(
    (worldX, worldY) => {
      const hasWhisper = Boolean(channelRef.current?.whisper);
      const minIntervalMs = hasWhisper ? 65 : 400;
      const now = Date.now();
      if (now - lastCursorSentRef.current < minIntervalMs) return;
      lastCursorSentRef.current = now;

      const payload = {
        user_id: myId,
        name: myName,
        x: Math.round(worldX),
        y: Math.round(worldY),
        tool,
        color: strokeColor,
      };
      if (hasWhisper) {
        try {
          channelRef.current.whisper("cursor", payload);
          return;
        } catch {
          // fallback to REST
        }
      }
      sendWhiteboardCursor(boardId, { x: payload.x, y: payload.y, tool }).catch(() => {});
    },
    [boardId, myId, myName, strokeColor, tool]
  );

  const handlePointerDown = (e) => {
    if (!svgRef.current) return;
    if (editingTextId) {
      finishTextEdit();
      return;
    }

    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore synthetic pointer events without active pointerId
    }

    const rect = svgRef.current.getBoundingClientRect();
    const pt = screenToWorld(e.clientX, e.clientY, rect, viewport);
    emitCursor(pt.x, pt.y);

    if (tool === "hand" || e.button === 1) {
      interactionRef.current = {
        mode: "pan",
        startX: e.clientX,
        startY: e.clientY,
        origPanX: viewport.panX,
        origPanY: viewport.panY,
      };
      return;
    }

    if (!canEdit) return;

    if (tool === "select") {
      const hit = [...elementsRef.current].reverse().find((el) => hitTestElement(el, pt.x, pt.y));
      setSelectedId(hit?.id || null);
      if (hit) {
        historyRef.current.push(elementsRef.current);
        interactionRef.current = {
          mode: "move",
          elementId: hit.id,
          startX: pt.x,
          startY: pt.y,
          origX: hit.x,
          origY: hit.y,
        };
      }
      return;
    }

    if (tool === "eraser") {
      const hit = [...elementsRef.current].reverse().find((el) => hitTestElement(el, pt.x, pt.y));
      if (hit) {
        historyRef.current.push(elementsRef.current);
        setElements((prev) => prev.filter((x) => x.id !== hit.id));
        commitChanges([], [hit.id]);
      }
      interactionRef.current = { mode: "erase" };
      return;
    }

    if (tool === "sticky" || tool === "text") {
      historyRef.current.push(elementsRef.current);
      const id = generateUuid();
      const newEl = {
        id,
        type: tool,
        x: pt.x,
        y: pt.y,
        width: tool === "sticky" ? 200 : 180,
        height: tool === "sticky" ? 130 : 40,
        rotation: 0,
        z_index: elementsRef.current.length + 1,
        props_json: {
          stroke: tool === "sticky" ? "#ca8a04" : strokeColor,
          fill: tool === "sticky" ? "#fef08a" : "transparent",
          strokeWidth,
          fontSize: tool === "sticky" ? 15 : 20,
          text: tool === "sticky" ? "Sticky note..." : "Double-click or edit text",
        },
      };
      setElements((prev) => [...prev, newEl]);
      setSelectedId(id);
      setEditingTextId(id);
      setEditingTextValue(newEl.props_json.text);
      commitChanges([newEl], []);
      return;
    }

    const id = generateUuid();
    const isStroke = tool === "pen" || tool === "highlighter";
    const draft = {
      id,
      type: tool,
      x: pt.x,
      y: pt.y,
      width: 0,
      height: 0,
      rotation: 0,
      z_index: elementsRef.current.length + 1,
      props_json: {
        stroke: strokeColor,
        fill: isStroke ? "none" : fillColor,
        strokeWidth,
        points: isStroke ? [{ x: 0, y: 0 }] : undefined,
      },
    };
    setDraftElement(draft);
    interactionRef.current = {
      mode: "draw",
      startX: pt.x,
      startY: pt.y,
      draft,
    };
  };

  const handlePointerMove = (e) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const pt = screenToWorld(e.clientX, e.clientY, rect, viewport);
    emitCursor(pt.x, pt.y);

    const state = interactionRef.current;
    if (!state) return;

    if (state.mode === "pan") {
      setViewport((vp) => ({
        ...vp,
        panX: state.origPanX + (e.clientX - state.startX),
        panY: state.origPanY + (e.clientY - state.startY),
      }));
      return;
    }

    if (state.mode === "move") {
      const dx = pt.x - state.startX;
      const dy = pt.y - state.startY;
      setElements((prev) =>
        prev.map((el) =>
          el.id === state.elementId ? { ...el, x: state.origX + dx, y: state.origY + dy } : el
        )
      );
      return;
    }

    if (state.mode === "erase" && canEdit) {
      const hit = [...elementsRef.current].reverse().find((el) => hitTestElement(el, pt.x, pt.y));
      if (hit) {
        setElements((prev) => prev.filter((x) => x.id !== hit.id));
        commitChanges([], [hit.id]);
      }
      return;
    }

    if (state.mode === "draw") {
      const d = state.draft;
      if (d.type === "pen" || d.type === "highlighter") {
        const nextPts = [...(d.props_json.points || []), { x: pt.x - d.x, y: pt.y - d.y }];
        const updated = { ...d, props_json: { ...d.props_json, points: nextPts } };
        state.draft = updated;
        setDraftElement(updated);
      } else {
        const updated = { ...d, width: pt.x - state.startX, height: pt.y - state.startY };
        state.draft = updated;
        setDraftElement(updated);
      }
    }
  };

  const handlePointerUp = (e) => {
    try {
      if (e?.currentTarget?.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore synthetic pointer events
    }
    const state = interactionRef.current;
    interactionRef.current = null;
    if (!state) return;

    if (state.mode === "move") {
      const moved = elementsRef.current.find((el) => el.id === state.elementId);
      if (moved) commitChanges([moved], []);
      return;
    }

    if (state.mode === "draw" && state.draft) {
      let finalized = state.draft;
      if (finalized.type === "pen" || finalized.type === "highlighter") {
        const simplified = simplifyPoints(finalized.props_json.points || []);
        if (simplified.length < 2) {
          setDraftElement(null);
          return;
        }
        finalized = { ...finalized, props_json: { ...finalized.props_json, points: simplified } };
      } else if (Math.abs(finalized.width) < 4 && Math.abs(finalized.height) < 4) {
        setDraftElement(null);
        return;
      }

      historyRef.current.push(elementsRef.current);
      setElements((prev) => [...prev, finalized]);
      setDraftElement(null);
      commitChanges([finalized], []);
    }
  };

  const finishTextEdit = () => {
    if (!editingTextId) return;
    const target = elementsRef.current.find((e) => e.id === editingTextId);
    if (target) {
      const updated = {
        ...target,
        props_json: { ...(target.props_json || {}), text: editingTextValue },
      };
      setElements((prev) => prev.map((e) => (e.id === target.id ? updated : e)));
      commitChanges([updated], []);
    }
    setEditingTextId(null);
  };

  const computeSnapshotDiff = (currentList, targetList) => {
    const currentMap = new Map(currentList.map((e) => [e.id, e]));
    const targetIds = new Set(targetList.map((e) => e.id));
    const deletedIds = currentList.filter((e) => !targetIds.has(e.id)).map((e) => e.id);
    const upserts = targetList.filter((targetEl) => {
      const curEl = currentMap.get(targetEl.id);
      if (!curEl) return true;
      return (
        curEl.x !== targetEl.x ||
        curEl.y !== targetEl.y ||
        curEl.width !== targetEl.width ||
        curEl.height !== targetEl.height ||
        curEl.rotation !== targetEl.rotation ||
        curEl.z_index !== targetEl.z_index ||
        curEl.type !== targetEl.type ||
        JSON.stringify(curEl.props_json || {}) !== JSON.stringify(targetEl.props_json || {})
      );
    });
    return { upserts, deletedIds };
  };

  const handleUndo = () => {
    const prevSnapshot = historyRef.current.undo(elementsRef.current);
    if (!prevSnapshot) return;
    const { upserts, deletedIds } = computeSnapshotDiff(elementsRef.current, prevSnapshot);
    setElements(prevSnapshot);
    if (upserts.length > 0 || deletedIds.length > 0) {
      commitChanges(upserts, deletedIds);
    }
  };

  const handleRedo = () => {
    const nextSnapshot = historyRef.current.redo(elementsRef.current);
    if (!nextSnapshot) return;
    const { upserts, deletedIds } = computeSnapshotDiff(elementsRef.current, nextSnapshot);
    setElements(nextSnapshot);
    if (upserts.length > 0 || deletedIds.length > 0) {
      commitChanges(upserts, deletedIds);
    }
  };

  const handleToggleLock = async () => {
    if (!isHost || !board) return;
    try {
      const res = await updateWhiteboard(boardId, { is_locked: !board.is_locked });
      setBoard((prev) => ({ ...prev, ...(res.whiteboard || {}), is_host: prev.is_host, can_edit: res.whiteboard?.can_edit ?? prev.can_edit }));
      notifySuccess(
        !board.is_locked
          ? t("boardLockedMsg", { defaultValue: "Board locked for students." })
          : t("boardUnlockedMsg", { defaultValue: "Board unlocked for editing." })
      );
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const handleClearAll = async () => {
    if (!isHost) return;
    const ok = await confirmAction({
      title: t("clearWhiteboardConfirm", { defaultValue: "Clear entire whiteboard?" }),
      confirmTone: "danger",
    });
    if (!ok) return;
    historyRef.current.push(elementsRef.current);
    setElements([]);
    commitChanges([], [], true);
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !canEdit) return;
    try {
      const res = await uploadWhiteboardAsset(boardId, file);
      if (res?.url) {
        const id = generateUuid();
        const el = {
          id,
          type: "image",
          x: Math.round((200 - viewport.panX) / viewport.zoom),
          y: Math.round((140 - viewport.panY) / viewport.zoom),
          width: 280,
          height: 200,
          rotation: 0,
          z_index: elementsRef.current.length + 1,
          props_json: { imageUrl: res.url, stroke: "#cbd5e1", strokeWidth: 1 },
        };
        historyRef.current.push(elementsRef.current);
        setElements((prev) => [...prev, el]);
        commitChanges([el], []);
      }
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      e.target.value = "";
    }
  };

  const handleExportSvg = () => {
    const svgText = exportElementsToSvg(elementsRef.current, board?.title || "Whiteboard");
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(board?.title || "whiteboard").replace(/\s+/g, "-").toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderShape = (el, isSelected = false) => {
    const p = el.props_json || {};
    const stroke = p.stroke || "#1d4ed8";
    const fill = p.fill || "none";
    const sw = Number(p.strokeWidth || 2.5);
    const w = Number(el.width || 0);
    const h = Number(el.height || 0);
    const bx = w >= 0 ? el.x : el.x + w;
    const by = h >= 0 ? el.y : el.y + h;
    const bw = Math.abs(w);
    const bh = Math.abs(h);

    const bounds = isSelected ? getElementBounds(el) : null;
    const selectionRing = isSelected && bounds ? (
      <rect
        x={bounds.x - 4}
        y={bounds.y - 4}
        width={Math.max(16, bounds.width) + 8}
        height={Math.max(16, bounds.height) + 8}
        rx={8}
        fill="none"
        stroke="#2563eb"
        strokeWidth={1.5 / viewport.zoom}
        strokeDasharray="5 4"
      />
    ) : null;

    if (el.type === "pen" || el.type === "highlighter") {
      const pts = (p.points || []).map((pt) => `${el.x + pt.x},${el.y + pt.y}`).join(" ");
      return (
        <g key={el.id}>
          <polyline
            points={pts}
            fill="none"
            stroke={stroke}
            strokeWidth={el.type === "highlighter" ? sw * 4 : sw}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={el.type === "highlighter" ? 0.35 : 1}
          />
          {selectionRing}
        </g>
      );
    }

    if (el.type === "rect" || el.type === "sticky") {
      return (
        <g
          key={el.id}
          onDoubleClick={() => {
            if (!canEdit) return;
            setEditingTextId(el.id);
            setEditingTextValue(p.text || "");
          }}
        >
          <rect
            x={bx}
            y={by}
            width={Math.max(12, bw)}
            height={Math.max(12, bh)}
            rx={el.type === "sticky" ? 10 : 12}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {p.text && (
            <foreignObject x={bx + 10} y={by + 10} width={Math.max(40, bw - 20)} height={Math.max(30, bh - 20)}>
              <div className="h-full w-full overflow-hidden whitespace-pre-wrap break-words text-sm font-medium text-slate-900">
                {p.text}
              </div>
            </foreignObject>
          )}
          {selectionRing}
        </g>
      );
    }

    if (el.type === "ellipse") {
      return (
        <g key={el.id}>
          <ellipse
            cx={bx + bw / 2}
            cy={by + bh / 2}
            rx={Math.max(6, bw / 2)}
            ry={Math.max(6, bh / 2)}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {selectionRing}
        </g>
      );
    }

    if (el.type === "diamond") {
      const pts = `${bx + bw / 2},${by} ${bx + bw},${by + bh / 2} ${bx + bw / 2},${by + bh} ${bx},${by + bh / 2}`;
      return (
        <g key={el.id}>
          <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={sw} />
          {selectionRing}
        </g>
      );
    }

    if (el.type === "line" || el.type === "arrow") {
      const x2 = el.x + w;
      const y2 = el.y + h;
      const angle = Math.atan2(y2 - el.y, x2 - el.x);
      const headLen = 12;
      const ax1 = x2 - headLen * Math.cos(angle - Math.PI / 6);
      const ay1 = y2 - headLen * Math.sin(angle - Math.PI / 6);
      const ax2 = x2 - headLen * Math.cos(angle + Math.PI / 6);
      const ay2 = y2 - headLen * Math.sin(angle + Math.PI / 6);
      return (
        <g key={el.id}>
          <line x1={el.x} y1={el.y} x2={x2} y2={y2} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          {el.type === "arrow" && (
            <polyline points={`${ax1},${ay1} ${x2},${y2} ${ax2},${ay2}`} fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          )}
          {selectionRing}
        </g>
      );
    }

    if (el.type === "text") {
      return (
        <g
          key={el.id}
          onDoubleClick={() => {
            if (!canEdit) return;
            setEditingTextId(el.id);
            setEditingTextValue(p.text || "");
          }}
        >
          <text
            x={el.x}
            y={el.y + (p.fontSize || 20)}
            fill={stroke}
            fontSize={p.fontSize || 20}
            fontWeight="600"
            fontFamily="sans-serif"
          >
            {p.text || ""}
          </text>
          {selectionRing}
        </g>
      );
    }

    if (el.type === "image" && p.imageUrl) {
      return (
        <g key={el.id}>
          <image
            href={resolveELearnAssetUrl(p.imageUrl)}
            x={bx}
            y={by}
            width={Math.max(40, bw)}
            height={Math.max(40, bh)}
            preserveAspectRatio="xMidYMid meet"
          />
          {selectionRing}
        </g>
      );
    }

    return null;
  };

  const activeCursors = useMemo(() => {
    const now = Date.now() / 1000;
    return Object.values(cursors).filter((c) => now - (c.updated_at || now) <= 20);
  }, [cursors]);

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-canvas text-sm text-muted ${embeddedBoardId ? "h-full" : "h-dvh"}`}>
        {t("loading", { defaultValue: "Loading Whiteboard Studio..." })}
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center gap-4 bg-canvas p-6 text-center ${embeddedBoardId ? "h-full" : "h-dvh"}`}>
        <div className="rounded-2xl border border-danger/30 bg-danger/10 p-5 text-sm text-danger">{error}</div>
        <button
          type="button"
          onClick={() => (onCloseEmbedded ? onCloseEmbedded() : navigate("/elearn/whiteboards"))}
          className="rounded-full bg-primary px-5 py-2 text-xs font-semibold text-on-primary"
        >
          {t("back", { defaultValue: "Back" })}
        </button>
      </div>
    );
  }

  return (
    <div
      data-label="whiteboard-studio"
      className={`relative flex w-full flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 ${
        embeddedBoardId ? "h-full" : "h-dvh min-h-dvh"
      }`}
    >
      {/* Top Floating Bar */}
      <header className="z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-lowest/95 px-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <ActionTooltip label={t("backToWhiteboards", { defaultValue: "Back to Whiteboards" })}>
            <button
              type="button"
              aria-label={t("backToWhiteboards", { defaultValue: "Back to Whiteboards" })}
              onClick={() => (onCloseEmbedded ? onCloseEmbedded() : navigate("/elearn/whiteboards"))}
              data-label="wb-studio-back-btn"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-foreground hover:bg-md-surface-high"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </button>
          </ActionTooltip>
          <span className="truncate font-display text-sm font-bold text-foreground">{board?.title}</span>
          {board?.join_code && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard?.writeText(board.join_code);
                } catch {
                  // Clipboard write permission may be denied in sandboxed contexts
                }
                notifySuccess(t("copied", { defaultValue: "Code copied." }));
              }}
              className="hidden items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-low px-2.5 py-0.5 font-mono text-xs text-primary sm:inline-flex"
            >
              <span>{board.join_code}</span>
              <Copy className="h-3 w-3" />
            </button>
          )}
          {!canEdit && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {t("readOnly", { defaultValue: "Read Only" })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-num inline-flex items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-low px-2.5 py-1 text-xs text-foreground">
            <Users className="h-3.5 w-3.5 text-primary" />
            <span>{Math.max(onlineMembers.length, activeCursors.length + 1)}</span>
          </span>

          {isHost && (
            <button
              type="button"
              onClick={handleToggleLock}
              data-label="wb-toggle-lock-btn"
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium ${
                board?.is_locked
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "border-md-outline-variant bg-md-surface-low text-foreground"
              }`}
            >
              {board?.is_locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {board?.is_locked ? t("unlock", { defaultValue: "Unlock" }) : t("lock", { defaultValue: "Lock" })}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-low px-3 text-xs font-medium text-foreground hover:bg-md-surface-high"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">SVG</span>
          </button>
        </div>
      </header>

      {/* Canvas + Floating Toolbars */}
      <div className="relative flex-1 overflow-hidden">
        {/* Dotted infinite grid background */}
        <svg
          ref={svgRef}
          data-label="wb-canvas-svg"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const delta = e.deltaY > 0 ? -0.1 : 0.1;
              setViewport((vp) => ({ ...vp, zoom: Math.min(3, Math.max(0.3, vp.zoom + delta)) }));
            } else {
              setViewport((vp) => ({ ...vp, panX: vp.panX - e.deltaX, panY: vp.panY - e.deltaY }));
            }
          }}
          className={`h-full w-full touch-none select-none ${
            tool === "hand" ? "cursor-grab active:cursor-grabbing" : canEdit ? "cursor-crosshair" : "cursor-default"
          }`}
          style={{
            backgroundImage: "radial-gradient(circle, rgba(148,163,184,0.38) 1px, transparent 1px)",
            backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
            backgroundPosition: `${viewport.panX}px ${viewport.panY}px`,
          }}
        >
          <g transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}>
            {elements.map((el) => renderShape(el, el.id === selectedId))}
            {draftElement ? renderShape(draftElement, false) : null}

            {/* Live Multi-User Remote Cursors */}
            {activeCursors.map((c) => (
              <g
                key={c.user_id}
                transform={`translate(${Number(c.x || 0)}, ${Number(c.y || 0)})`}
                style={{ transition: "transform 80ms linear" }}
              >
                <polygon points="0,0 0,16 5,12 10,12" fill={c.color || "#2563eb"} stroke="#ffffff" strokeWidth="1" />
                <rect x="10" y="10" rx="6" width={Math.max(54, String(c.name || "").length * 7 + 16)} height="20" fill={c.color || "#2563eb"} />
                <text x="18" y="24" fill="#ffffff" fontSize="11" fontWeight="600" fontFamily="sans-serif">
                  {c.name || "User"}
                </text>
              </g>
            ))}
          </g>
        </svg>

        {/* Floating Left Tool Rail */}
        {canEdit && (
          <div className="absolute start-3 top-1/2 z-20 flex max-h-[calc(100%-8rem)] -translate-y-1/2 flex-col gap-1 overflow-y-auto rounded-2xl border border-md-outline-variant bg-md-surface-lowest/95 p-1.5 shadow-lg backdrop-blur-md">
            {TOOLS.map((tItem) => {
              const Icon = tItem.icon;
              const active = tool === tItem.id;
              const toolLabel = t(tItem.labelKey, { defaultValue: tItem.label });
              return (
                <ActionTooltip key={tItem.id} label={toolLabel}>
                  <button
                    type="button"
                    aria-label={toolLabel}
                    data-label={`wb-tool-${tItem.id}`}
                    onClick={() => setTool(tItem.id)}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                      active ? "bg-primary text-on-primary" : "text-muted hover:bg-md-surface-high hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </button>
                </ActionTooltip>
              );
            })}
            <ActionTooltip label={t("insertImage", { defaultValue: "Upload Image" })}>
              <label
                aria-label={t("insertImage", { defaultValue: "Upload Image" })}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-muted hover:bg-md-surface-high hover:text-foreground"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <input type="file" accept="image/*" className="hidden" onChange={handleUploadImage} />
              </label>
            </ActionTooltip>
          </div>
        )}

        {/* Inline Text / Sticky Note Editor */}
        {editingTextId && (
          <div className="absolute bottom-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-primary bg-md-surface-lowest p-2 shadow-xl">
            <textarea
              rows={2}
              autoFocus
              value={editingTextValue}
              onChange={(e) => setEditingTextValue(e.target.value)}
              className="w-64 rounded-xl border border-md-outline-variant bg-md-surface-low p-2 text-xs text-foreground focus:outline-none"
            />
            <button
              type="button"
              onClick={finishTextEdit}
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary"
            >
              {t("done", { defaultValue: "Done" })}
            </button>
          </div>
        )}

        {/* Bottom Dock: Colors, Undo/Redo, Zoom */}
        <div className="absolute bottom-3 left-1/2 z-20 flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-2 rounded-full border border-md-outline-variant bg-md-surface-lowest/95 px-3 py-1.5 shadow-lg backdrop-blur-md">
          {canEdit && (
            <>
              <div className="flex items-center gap-1">
                {COLORS.map((col) => {
                  const colorLabel = t("wbStrokeColor", {
                    defaultValue: "Stroke color {{color}}",
                    color: col,
                  });
                  return (
                    <ActionTooltip key={col} label={colorLabel}>
                      <button
                        type="button"
                        aria-label={colorLabel}
                        onClick={() => setStrokeColor(col)}
                        className={`h-5 w-5 rounded-full border ${strokeColor === col ? "ring-2 ring-primary ring-offset-1" : "border-md-outline-variant"}`}
                        style={{ backgroundColor: col }}
                      />
                    </ActionTooltip>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setFillColor((prev) => (prev === "transparent" ? `${strokeColor}26` : "transparent"))}
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  fillColor !== "transparent"
                    ? "border-primary bg-md-primary-container text-md-on-primary-container"
                    : "border-md-outline-variant text-muted"
                }`}
                title="Toggle shape fill"
              >
                {t("fill", { defaultValue: "Fill" })}
              </button>
              <input
                type="range"
                min={1}
                max={12}
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                className="w-16 accent-primary"
                title="Stroke width"
              />
              <ActionTooltip label={t("undo", { defaultValue: "Undo" })}>
                <button
                  type="button"
                  aria-label={t("undo", { defaultValue: "Undo" })}
                  onClick={handleUndo}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-foreground hover:bg-md-surface-high"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </ActionTooltip>
              <ActionTooltip label={t("redo", { defaultValue: "Redo" })}>
                <button
                  type="button"
                  aria-label={t("redo", { defaultValue: "Redo" })}
                  onClick={handleRedo}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-foreground hover:bg-md-surface-high"
                >
                  <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </ActionTooltip>
              {isHost && (
                <ActionTooltip label={t("wbClearBoard", { defaultValue: "Clear board" })}>
                  <button
                    type="button"
                    aria-label={t("wbClearBoard", { defaultValue: "Clear board" })}
                    onClick={handleClearAll}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </ActionTooltip>
              )}
              <span className="h-4 w-px bg-md-outline-variant" />
            </>
          )}

          <div className="flex items-center gap-1 text-xs">
            <ActionTooltip label={t("zoomOut", { defaultValue: "Zoom out" })}>
              <button
                type="button"
                aria-label={t("zoomOut", { defaultValue: "Zoom out" })}
                onClick={() => setViewport((vp) => ({ ...vp, zoom: Math.max(0.3, vp.zoom - 0.15) }))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-md-surface-high"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </ActionTooltip>
            <button
              type="button"
              onClick={() => setViewport({ panX: 0, panY: 0, zoom: 1 })}
              className="font-mono-num px-1.5 text-[11px] font-semibold text-foreground"
            >
              {Math.round(viewport.zoom * 100)}%
            </button>
            <ActionTooltip label={t("zoomIn", { defaultValue: "Zoom in" })}>
              <button
                type="button"
                aria-label={t("zoomIn", { defaultValue: "Zoom in" })}
                onClick={() => setViewport((vp) => ({ ...vp, zoom: Math.min(3, vp.zoom + 0.15) }))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-md-surface-high"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </ActionTooltip>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WhiteboardStudio;
