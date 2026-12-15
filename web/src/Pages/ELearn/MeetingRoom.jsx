import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Copy,
  Hand,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PenTool,
  PhoneOff,
  Send,
  Unlock,
  Users,
  Video,
  VideoOff,
  VolumeX,
} from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import useEcho from "@/config/echo.js";
import { extractApiErrors } from "@/config/axios.js";
import {
  getMeeting,
  joinMeeting,
  leaveMeeting,
  pollMeetingSignals,
  sendMeetingHostAction,
  sendMeetingSignal,
} from "@/services/elearn.js";
import { notifyError, notifyInfo, notifySuccess } from "@/utils/feedback.js";
import { ActionButton } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { StatusBadge } from "@/Components/UI/Primitives";
import { WhiteboardStudio } from "./WhiteboardStudio";

function RemoteVideoTile({ stream, participant, isHostView, onMutePeer, onKickPeer }) {
  const { t } = useTranslation();
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const u = participant?.user || {};
  const name = [u.firstname, u.lastname].filter(Boolean).join(" ").trim() || u.email || "Participant";

  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-[22px] border border-slate-800 bg-slate-900 text-white">
      {stream && !participant?.is_camera_off ? (
        <video ref={videoRef} autoPlay playsInline className="h-full w-full object-cover" />
      ) : (
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/30 font-display text-xl font-bold text-white">
            {name.slice(0, 2).toUpperCase()}
          </div>
          <span className="text-xs text-slate-300">{name}</span>
        </div>
      )}

      <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-1 text-xs backdrop-blur-sm">
          {participant?.is_muted ? <MicOff className="h-3.5 w-3.5 text-rose-400" /> : <Mic className="h-3.5 w-3.5 text-emerald-400" />}
          <span className="truncate font-medium">{name}</span>
          {participant?.hand_raised && <Hand className="h-3.5 w-3.5 text-amber-400" />}
        </div>
      {isHostView && (
          <div className="flex items-center gap-1">
            <ActionTooltip label={t("muteParticipant", { defaultValue: "Mute" })}>
              <button
                type="button"
                aria-label={t("muteParticipant", { defaultValue: "Mute" })}
                onClick={() => onMutePeer(participant.user_id)}
                className="rounded-full bg-slate-950/80 p-1.5 text-xs text-slate-200 hover:bg-amber-600"
              >
                <VolumeX className="h-3 w-3" aria-hidden="true" />
              </button>
            </ActionTooltip>
            <ActionTooltip label={t("remove", { defaultValue: "Remove" })}>
              <button
                type="button"
                aria-label={t("remove", { defaultValue: "Remove" })}
                onClick={() => onKickPeer(participant.user_id)}
                className="rounded-full bg-slate-950/80 p-1.5 text-xs text-slate-200 hover:bg-rose-600"
              >
                <PhoneOff className="h-3 w-3" aria-hidden="true" />
              </button>
            </ActionTooltip>
          </div>
        )}
      </div>
    </div>
  );
}

export function MeetingRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const user = useAtomValue(userAtom);
  const myId = String(user?.id || window.localStorage.getItem("user_id") || "");
  const myName = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim() || user?.email || "Me";
  const echo = useEcho();

  const [meeting, setMeeting] = useState(null);
  const [iceServers, setIceServers] = useState([{ urls: ["stun:stun.l.google.com:19302"] }]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenOn, setScreenOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [drawer, setDrawer] = useState(null); // "chat" | "people" | null
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");

  const localStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const peersRef = useRef(new Map());
  const politeStateRef = useRef(new Map());
  const channelRef = useRef(null);
  const lastSignalIdRef = useRef(0);
  const joinedRef = useRef(false);

  useEffect(() => {
    joinedRef.current = joined;
  }, [joined]);

  const isHost = Boolean(meeting?.is_host || meeting?.host_user_id === myId);

  const loadRoomMeta = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getMeeting(id);
      setMeeting(res.meeting);
      setParticipants(res.meeting?.participants || []);
      if (Array.isArray(res.ice_servers) && res.ice_servers.length > 0) {
        setIceServers(res.ice_servers);
      }
    } catch (err) {
      setError(extractApiErrors(err).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRoomMeta();
  }, [loadRoomMeta]);

  const stopMediaTracks = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
  }, []);

  const acquireLocalMedia = useCallback(async (audio = true, video = true) => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio,
        video: video ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 } } : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    acquireLocalMedia(true, true);
    return () => {
      stopMediaTracks();
      if (joinedRef.current) {
        leaveMeeting(id).catch(() => {});
      }
    };
  }, [acquireLocalMedia, id, stopMediaTracks]);

  const emitSignal = useCallback(
    async (type, payload, toUserId = null) => {
      const msg = {
        id: Date.now(),
        from_user_id: myId,
        to_user_id: toUserId,
        type,
        payload,
      };
      if (channelRef.current?.whisper) {
        try {
          channelRef.current.whisper("rtc-signal", msg);
        } catch {
          // continue to REST backup for persistent/guaranteed signals
        }
      }
      try {
        await sendMeetingSignal(id, { to_user_id: toUserId, type, payload });
      } catch {
        // best-effort signal
      }
    },
    [id, myId]
  );

  const getOrCreatePeer = useCallback(
    (peerUserId) => {
      const pid = String(peerUserId);
      if (peersRef.current.has(pid)) return peersRef.current.get(pid);
      if (typeof RTCPeerConnection === "undefined") return null;

      const pc = new RTCPeerConnection({ iceServers });
      politeStateRef.current.set(pid, { makingOffer: false, ignoreOffer: false, polite: myId < pid });

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      pc.onicecandidate = (evt) => {
        if (evt.candidate) {
          emitSignal("ice", { candidate: evt.candidate.toJSON() }, pid);
        }
      };

      pc.onnegotiationneeded = async () => {
        const st = politeStateRef.current.get(pid);
        try {
          if (st) st.makingOffer = true;
          await pc.setLocalDescription();
          await emitSignal("offer", { description: pc.localDescription.toJSON() }, pid);
        } catch {
          // handled safely
        } finally {
          if (st) st.makingOffer = false;
        }
      };

      pc.ontrack = (evt) => {
        const [stream] = evt.streams;
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [pid]: stream }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (["failed", "closed"].includes(pc.connectionState)) {
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[pid];
            return next;
          });
        }
      };

      peersRef.current.set(pid, pc);
      return pc;
    },
    [emitSignal, iceServers, myId]
  );

  const handleIncomingSignal = useCallback(
    async (sig) => {
      const fromId = String(sig.from_user_id || "");
      if (!fromId || fromId === myId) return;
      if (sig.to_user_id && String(sig.to_user_id) !== myId) return;
      const payload = sig.payload || sig.payload_json || {};

      if (sig.type === "chat") {
        setChatMessages((prev) => [...prev, { id: sig.id || Date.now(), sender: payload.name || "Member", text: payload.text || "" }]);
        return;
      }

      if (sig.type === "mute" && (payload.mute_all || payload.muted)) {
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((tr) => {
            tr.enabled = false;
          });
        }
        setMicOn(false);
        notifyInfo(t("elearnMutedByHost", { defaultValue: "Host muted microphones." }));
        return;
      }

      if (sig.type === "kick") {
        stopMediaTracks();
        setJoined(false);
        notifyError(t("elearnRemovedFromRoom", { defaultValue: "You were removed from the meeting." }));
        navigate("/elearn/meetings");
        return;
      }

      if (sig.type === "leave") {
        const pc = peersRef.current.get(fromId);
        if (pc) {
          pc.close();
          peersRef.current.delete(fromId);
        }
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[fromId];
          return next;
        });
        if (payload.room_ended) {
          stopMediaTracks();
          setJoined(false);
          notifyInfo(t("elearnMeetingEnded", { defaultValue: "Meeting ended by host." }));
          navigate("/elearn/meetings");
        }
        return;
      }

      if (sig.type === "join") {
        // Polite side initiates connection cleanly when a new peer announces join
        if (myId < fromId) {
          getOrCreatePeer(fromId);
        }
        return;
      }

      if (sig.type === "offer" || sig.type === "answer") {
        const pc = getOrCreatePeer(fromId);
        if (!pc) return;
        const st = politeStateRef.current.get(fromId) || { polite: myId < fromId, makingOffer: false, ignoreOffer: false };
        const desc = payload.description || (payload.sdp ? { type: sig.type, sdp: payload.sdp } : null);
        if (!desc) return;
        try {
          const offerCollision = desc.type === "offer" && (st.makingOffer || pc.signalingState !== "stable");
          st.ignoreOffer = !st.polite && offerCollision;
          if (st.ignoreOffer) return;
          await pc.setRemoteDescription(desc);
          if (desc.type === "offer") {
            await pc.setLocalDescription();
            await emitSignal("answer", { description: pc.localDescription.toJSON() }, fromId);
          }
        } catch {
          // ignore transient SDP glare
        }
        return;
      }

      if (sig.type === "ice" && payload.candidate) {
        const pc = getOrCreatePeer(fromId);
        if (!pc) return;
        try {
          await pc.addIceCandidate(payload.candidate);
        } catch {
          // ignore late ICE candidate
        }
      }
    },
    [emitSignal, getOrCreatePeer, myId, navigate, stopMediaTracks, t]
  );

  // Signaling Channel + REST Polling Fallback
  useEffect(() => {
    if (!joined || !id) return undefined;
    let active = true;

    if (echo) {
      const ch = echo.join(`elearn.meeting.${id}`);
      channelRef.current = ch;
      ch.listen(".meeting.signal", (evt) => {
        if (active) handleIncomingSignal(evt);
      }).listenForWhisper("rtc-signal", (evt) => {
        if (active) handleIncomingSignal(evt);
      });
    }

    const timer = setInterval(async () => {
      if (!active) return;
      try {
        const res = await pollMeetingSignals(id, lastSignalIdRef.current);
        if (!active) return;
        if (Array.isArray(res.participants)) setParticipants(res.participants);
        if (Array.isArray(res.signals)) {
          for (const sig of res.signals) {
            if (sig.id > lastSignalIdRef.current) lastSignalIdRef.current = sig.id;
            await handleIncomingSignal(sig);
          }
        }
      } catch {
        // silent poll
      }
    }, 2000);

    return () => {
      active = false;
      clearInterval(timer);
      if (echo && channelRef.current) {
        echo.leave(`elearn.meeting.${id}`);
        channelRef.current = null;
      }
    };
  }, [echo, handleIncomingSignal, id, joined]);

  const handleJoinNow = async () => {
    setJoining(true);
    try {
      const res = await joinMeeting(id, { is_muted: !micOn, is_camera_off: !camOn });
      setMeeting(res.meeting);
      setParticipants(res.participants || []);
      if (Array.isArray(res.ice_servers)) setIceServers(res.ice_servers);
      setJoined(true);
      for (const p of res.participants || []) {
        if (String(p.user_id) !== myId && myId < String(p.user_id)) {
          getOrCreatePeer(p.user_id);
        }
      }
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async () => {
    stopMediaTracks();
    setJoined(false);
    await leaveMeeting(id).catch(() => {});
    navigate("/elearn/meetings");
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((tr) => {
        tr.enabled = next;
      });
    }
    if (joined) emitSignal("media", { is_muted: !next, is_camera_off: !camOn });
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((tr) => {
        tr.enabled = next;
      });
    }
    if (joined) emitSignal("media", { is_muted: !micOn, is_camera_off: !next });
  };

  const toggleScreenShare = async () => {
    if (!navigator?.mediaDevices?.getDisplayMedia) return;
    if (screenOn) {
      setScreenOn(false);
      await acquireLocalMedia(micOn, camOn);
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrack.onended = () => {
        setScreenOn(false);
        acquireLocalMedia(micOn, camOn);
      };
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) sender.replaceTrack(screenTrack);
      });
      if (localVideoRef.current) localVideoRef.current.srcObject = displayStream;
      setScreenOn(true);
    } catch {
      // user cancelled picker
    }
  };

  const toggleRaiseHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    emitSignal("hand", { hand_raised: next });
  };

  const sendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setChatMessages((prev) => [...prev, { id: Date.now(), sender: myName, text }]);
    setChatInput("");
    emitSignal("chat", { name: myName, text });
  };

  const remoteParticipants = useMemo(
    () => participants.filter((p) => String(p.user_id) !== myId),
    [myId, participants]
  );

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-slate-950 text-sm text-slate-300">
        {t("loading", { defaultValue: "Preparing meeting room..." })}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-white">
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-5 text-sm text-rose-200">{error}</div>
        <ActionButton onClick={() => navigate("/elearn/meetings")}>{t("back", { defaultValue: "Back" })}</ActionButton>
      </div>
    );
  }

  if (!joined) {
    return (
      <div data-label="meeting-lobby" className="flex min-h-dvh flex-col items-center justify-center bg-slate-950 p-6 text-white">
        <div className="grid w-full max-w-4xl grid-cols-1 gap-8 rounded-[28px] border border-slate-800 bg-slate-900/90 p-6 lg:grid-cols-12 lg:p-8">
          <div className="space-y-4 lg:col-span-7">
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-black">
              <video ref={localVideoRef} autoPlay muted playsInline className={`h-full w-full object-cover ${camOn ? "" : "hidden"}`} />
              {!camOn && (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/30 font-display text-2xl font-bold">
                  {myName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="absolute bottom-3 start-1/2 flex -translate-x-1/2 items-center gap-2">
                <ActionTooltip
                  label={
                    micOn
                      ? t("muteMic", { defaultValue: "Mute microphone" })
                      : t("unmuteMic", { defaultValue: "Unmute microphone" })
                  }
                >
                  <button
                    type="button"
                    aria-label={
                      micOn
                        ? t("muteMic", { defaultValue: "Mute microphone" })
                        : t("unmuteMic", { defaultValue: "Unmute microphone" })
                    }
                    onClick={toggleMic}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${micOn ? "bg-slate-800 text-white" : "bg-rose-600 text-white"}`}
                  >
                    {micOn ? <Mic className="h-4 w-4" aria-hidden="true" /> : <MicOff className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </ActionTooltip>
                <ActionTooltip
                  label={
                    camOn
                      ? t("disableCamera", { defaultValue: "Turn off camera" })
                      : t("enableCamera", { defaultValue: "Turn on camera" })
                  }
                >
                  <button
                    type="button"
                    aria-label={
                      camOn
                        ? t("disableCamera", { defaultValue: "Turn off camera" })
                        : t("enableCamera", { defaultValue: "Turn on camera" })
                    }
                    onClick={toggleCam}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${camOn ? "bg-slate-800 text-white" : "bg-rose-600 text-white"}`}
                  >
                    {camOn ? <Video className="h-4 w-4" aria-hidden="true" /> : <VideoOff className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </ActionTooltip>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-6 lg:col-span-5">
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => navigate("/elearn/meetings")}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                <span>{t("backToMeetings", { defaultValue: "Back to Meetings" })}</span>
              </button>
              <h1 className="font-display text-2xl font-bold">{meeting?.title}</h1>
              {meeting?.description && <p className="text-xs text-slate-300">{meeting.description}</p>}
              <div className="flex flex-wrap gap-2 text-xs">
                <StatusBadge tone="info">{meeting?.join_code}</StatusBadge>
                <StatusBadge tone="neutral">{participants.length}/{meeting?.max_participants} {t("participants", { defaultValue: "in call" })}</StatusBadge>
              </div>
            </div>

            <ActionButton
              size="lg"
              loading={joining}
              onClick={handleJoinNow}
              data-label="meeting-lobby-join-btn"
              className="w-full"
            >
              <span>{t("elearnJoinNow", { defaultValue: "Join Meeting Now" })}</span>
            </ActionButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-label="meeting-room-active" className="flex h-dvh w-full flex-col overflow-hidden bg-slate-950 text-white">
      {/* Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
          <span className="truncate font-display text-sm font-bold">{meeting?.title}</span>
          {meeting?.join_code && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(meeting.join_code);
                notifySuccess(t("copied", { defaultValue: "Code copied." }));
              }}
              className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-xs text-sky-300"
            >
              <span>{meeting.join_code}</span>
              <Copy className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isHost && (
            <>
              <button
                type="button"
                onClick={() => sendMeetingHostAction(id, "mute_all")}
                className="hidden rounded-full bg-slate-800 px-3 py-1 text-xs font-medium hover:bg-slate-700 sm:inline-flex"
              >
                {t("muteAll", { defaultValue: "Mute All" })}
              </button>
              <button
                type="button"
                onClick={() =>
                  sendMeetingHostAction(id, "toggle_lock").then((r) => setMeeting(r.meeting))
                }
                className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-xs font-medium hover:bg-slate-700"
              >
                {meeting?.is_locked ? <Lock className="h-3 w-3 text-amber-400" /> : <Unlock className="h-3 w-3" />}
                <span>{meeting?.is_locked ? t("unlock", { defaultValue: "Unlock" }) : t("lock", { defaultValue: "Lock" })}</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Call Stage + Optional Split Whiteboard & Drawer */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={`flex min-w-0 flex-1 flex-col p-3 ${
            showWhiteboard ? "lg:w-1/3 lg:max-w-md lg:flex-none" : ""
          }`}
        >
          <div className={`grid flex-1 gap-3 overflow-y-auto ${remoteParticipants.length === 0 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
            {/* Self Tile */}
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-[22px] border border-primary/50 bg-slate-900">
              <video ref={localVideoRef} autoPlay muted playsInline className={`h-full w-full object-cover ${camOn || screenOn ? "" : "hidden"}`} />
              {!camOn && !screenOn && (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/40 font-display text-xl font-bold">
                  {myName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="absolute bottom-2.5 start-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-1 text-xs">
                {micOn ? <Mic className="h-3.5 w-3.5 text-emerald-400" /> : <MicOff className="h-3.5 w-3.5 text-rose-400" />}
                <span>{myName} ({t("you", { defaultValue: "You" })})</span>
                {handRaised && <Hand className="h-3.5 w-3.5 text-amber-400" />}
              </div>
            </div>

            {remoteParticipants.map((p) => (
              <RemoteVideoTile
                key={p.user_id}
                participant={p}
                stream={remoteStreams[String(p.user_id)]}
                isHostView={isHost}
                onMutePeer={(uid) => sendMeetingHostAction(id, "mute_user", uid)}
                onKickPeer={(uid) => sendMeetingHostAction(id, "kick_user", uid)}
              />
            ))}
          </div>
        </div>

        {/* Integrated Split Miro Whiteboard */}
        {showWhiteboard && meeting?.whiteboard_id && (
          <div className="min-w-0 flex-1 border-s border-slate-800">
            <WhiteboardStudio
              embeddedBoardId={meeting.whiteboard_id}
              onCloseEmbedded={() => setShowWhiteboard(false)}
            />
          </div>
        )}

        {/* Right Side Drawer: Chat or People */}
        {drawer && (
          <aside className="flex w-72 shrink-0 flex-col border-s border-slate-800 bg-slate-900 sm:w-80">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-xs font-bold">
              <span>{drawer === "chat" ? t("chat", { defaultValue: "In-Call Chat" }) : t("participants", { defaultValue: "Participants" })}</span>
              <ActionTooltip label={t("close", { defaultValue: "Close" })}>
                <button
                  type="button"
                  aria-label={t("close", { defaultValue: "Close" })}
                  onClick={() => setDrawer(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </ActionTooltip>
            </div>
            {drawer === "chat" ? (
              <>
                <div className="flex-1 space-y-2 overflow-y-auto p-3 text-xs">
                  {chatMessages.map((m) => (
                    <div key={m.id} className="rounded-xl bg-slate-800 p-2.5">
                      <div className="font-semibold text-sky-300">{m.sender}</div>
                      <div className="mt-0.5 text-slate-100">{m.text}</div>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendChat} className="flex gap-1.5 border-t border-slate-800 p-2.5">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={t("sendMessage", { defaultValue: "Type message..." })}
                    className="h-9 flex-1 rounded-full bg-slate-800 px-3 text-xs text-white focus:outline-none"
                  />
                  <ActionTooltip label={t("sendMessage", { defaultValue: "Send message" })}>
                    <button
                      type="submit"
                      aria-label={t("sendMessage", { defaultValue: "Send message" })}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-on-primary"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </ActionTooltip>
                </form>
              </>
            ) : (
              <div className="flex-1 divide-y divide-slate-800 overflow-y-auto p-3 text-xs">
                {participants.map((p) => {
                  const pName = [p.user?.firstname, p.user?.lastname].filter(Boolean).join(" ") || p.user?.email || p.user_id;
                  return (
                    <div key={p.id || p.user_id} className="flex items-center justify-between py-2.5">
                      <span className="truncate">{pName}</span>
                      <span className="text-[10px] uppercase text-slate-400">{p.role}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Meet Control Dock */}
      <footer className="flex h-16 shrink-0 items-center justify-center gap-2.5 border-t border-slate-800 bg-slate-900 px-4">
        <ActionTooltip
          label={
            micOn
              ? t("muteMic", { defaultValue: "Mute microphone" })
              : t("unmuteMic", { defaultValue: "Unmute microphone" })
          }
        >
          <button
            type="button"
            aria-label={
              micOn
                ? t("muteMic", { defaultValue: "Mute microphone" })
                : t("unmuteMic", { defaultValue: "Unmute microphone" })
            }
            onClick={toggleMic}
            data-label="meet-toggle-mic"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              micOn ? "bg-slate-800 hover:bg-slate-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {micOn ? <Mic className="h-4 w-4" aria-hidden="true" /> : <MicOff className="h-4 w-4" aria-hidden="true" />}
          </button>
        </ActionTooltip>

        <ActionTooltip
          label={
            camOn
              ? t("disableCamera", { defaultValue: "Turn off camera" })
              : t("enableCamera", { defaultValue: "Turn on camera" })
          }
        >
          <button
            type="button"
            aria-label={
              camOn
                ? t("disableCamera", { defaultValue: "Turn off camera" })
                : t("enableCamera", { defaultValue: "Turn on camera" })
            }
            onClick={toggleCam}
            data-label="meet-toggle-cam"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              camOn ? "bg-slate-800 hover:bg-slate-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {camOn ? <Video className="h-4 w-4" aria-hidden="true" /> : <VideoOff className="h-4 w-4" aria-hidden="true" />}
          </button>
        </ActionTooltip>

        <ActionTooltip
          label={
            screenOn
              ? t("stopScreenShare", { defaultValue: "Stop sharing" })
              : t("shareScreen", { defaultValue: "Share screen" })
          }
        >
          <button
            type="button"
            aria-label={
              screenOn
                ? t("stopScreenShare", { defaultValue: "Stop sharing" })
                : t("shareScreen", { defaultValue: "Share screen" })
            }
            onClick={toggleScreenShare}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              screenOn ? "bg-primary text-on-primary" : "bg-slate-800 hover:bg-slate-700"
            }`}
          >
            <MonitorUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </ActionTooltip>

        <ActionTooltip
          label={
            handRaised
              ? t("lowerHand", { defaultValue: "Lower hand" })
              : t("raiseHand", { defaultValue: "Raise hand" })
          }
        >
          <button
            type="button"
            aria-label={
              handRaised
                ? t("lowerHand", { defaultValue: "Lower hand" })
                : t("raiseHand", { defaultValue: "Raise hand" })
            }
            onClick={toggleRaiseHand}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              handRaised ? "bg-amber-500 text-slate-950" : "bg-slate-800 hover:bg-slate-700"
            }`}
          >
            <Hand className="h-4 w-4" aria-hidden="true" />
          </button>
        </ActionTooltip>

        {meeting?.whiteboard_id && (
          <button
            type="button"
            onClick={() => setShowWhiteboard((s) => !s)}
            data-label="meet-toggle-wb"
            className={`inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors ${
              showWhiteboard ? "bg-primary text-on-primary" : "bg-slate-800 hover:bg-slate-700"
            }`}
          >
            <PenTool className="h-4 w-4" />
            <span className="hidden sm:inline">{t("whiteboard", { defaultValue: "Whiteboard" })}</span>
          </button>
        )}

        <ActionTooltip label={t("chat", { defaultValue: "Chat" })}>
          <button
            type="button"
            aria-label={t("chat", { defaultValue: "Chat" })}
            onClick={() => setDrawer((d) => (d === "chat" ? null : "chat"))}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              drawer === "chat" ? "bg-primary text-on-primary" : "bg-slate-800 hover:bg-slate-700"
            }`}
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </button>
        </ActionTooltip>

        <ActionTooltip label={t("participants", { defaultValue: "Participants" })}>
          <button
            type="button"
            aria-label={t("participants", { defaultValue: "Participants" })}
            onClick={() => setDrawer((d) => (d === "people" ? null : "people"))}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              drawer === "people" ? "bg-primary text-on-primary" : "bg-slate-800 hover:bg-slate-700"
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
          </button>
        </ActionTooltip>

        <button
          type="button"
          onClick={handleLeave}
          data-label="meet-leave-btn"
          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-rose-600 px-5 text-xs font-bold text-white hover:bg-rose-700"
        >
          <PhoneOff className="h-4 w-4" />
          <span className="hidden sm:inline">{t("leave", { defaultValue: "Leave" })}</span>
        </button>
      </footer>
    </div>
  );
}

export default MeetingRoom;
