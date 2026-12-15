import { callConnected, endCall, receiveCall, startCall, toggleMute, toggleSpeakerMute,setVideoCall,toggleCameraOff } from "../store/slices/callSlice";
import { addMessage, getConversationId } from "../store/slices/chatSlice";
import { store } from "../store/store";
import { encodeMessage } from "../utils/messageFormat";
import { sendJsonMessage } from "./websocketService";

export const CALL_SIGNAL_PREFIX = "[CALL_SIGNAL]";
const RTC_CONFIG: RTCConfiguration = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turn:openrelay.metered.ca:443?transport=tcp"], username: "openrelayproject", credential: "openrelayproject" },
    ],
};
let pc: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;
let remoteStream: MediaStream | null = null;
let remoteAudio: HTMLAudioElement | null = null;
let pendingIce: RTCIceCandidateInit[] = [];
let isCaller = false;
let hasAccepted = false;
let signalQueue: Promise<void> = Promise.resolve();
const chunkBuffers = new Map<string, { parts: (string | undefined)[]; count: number }>();
let speakingTimer: ReturnType<typeof setInterval> | null = null;
let streamListener: ((streams: { local: MediaStream | null; remote: MediaStream | null }) => void) | null = null;
export function subscribeCallStreams(listener: typeof streamListener) {
    streamListener = listener;
    listener?.({ local: localStream, remote: remoteStream });
}
export function startSpeakingCheck(onSpeaking: (speaking: boolean) => void) {
    stopSpeakingCheck();
    speakingTimer = setInterval(() => {
        const level = pc?.getReceivers().find((r) => r.track?.kind === "audio")?.getSynchronizationSources()[0]?.audioLevel ?? 0;
        onSpeaking(level > 0.02);
    }, 150);
}
export function stopSpeakingCheck() {
    if (speakingTimer) clearInterval(speakingTimer);
    speakingTimer = null;
}
export function isCallSignal(text: unknown): text is string {
    return typeof text === "string" && text.startsWith(CALL_SIGNAL_PREFIX);
}
function sendSignal(to: string, payload: object, raw = JSON.stringify(payload)): void {
    if (raw.length > 1500 && !("d" in payload)) {
        const id = Math.random().toString(36).slice(2, 10), n = Math.ceil(raw.length / 1000);
        for (let i = 0; i < n; i++) sendSignal(to, { type: "chunk", id, i, n, d: raw.slice(i * 1000, (i + 1) * 1000) });
        return;
    }
    sendJsonMessage({
        action: "onchat",
        data: {
            event: "SEND_CHAT",
            data: { type: "people", to, mes: CALL_SIGNAL_PREFIX + raw },
        },
    });
}
async function createPeer(peerUsername: string) {
    const { isMuted, isVideoCall, isCameraOff } = store.getState().audio;
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: isVideoCall });
    } catch (err) {
        if (!isVideoCall) {
            console.error("[Call] Lỗi mở thiết bị:", err);
            hangupCall();
            return null;
        }
        try {
            localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } catch {
            localStream = null;
        }
    }
    localStream?.getAudioTracks().forEach((track) => {
        track.enabled = !isMuted;
    });
    localStream?.getVideoTracks().forEach((track) => {
        track.enabled = !isCameraOff;
    });
    streamListener?.({ local: localStream, remote: remoteStream });
    pc = new RTCPeerConnection(RTC_CONFIG);

    localStream?.getTracks().forEach((track) => pc!.addTrack(track, localStream!));
    if (isCaller) {
        if (!localStream || localStream.getAudioTracks().length === 0) pc.addTransceiver("audio", { direction: "recvonly" });
        if (isVideoCall && (!localStream || localStream.getVideoTracks().length === 0)) pc.addTransceiver("video", { direction: "recvonly" });
    }

    pc.onicecandidate = (e) => {
        if (e.candidate) sendSignal(peerUsername, { type: "ice", candidate: e.candidate });
    };
    pc.ontrack = (e) => {
        remoteStream = e.streams[0] ?? null;
        streamListener?.({ local: localStream, remote: remoteStream });
        if (store.getState().audio.isVideoCall) return;
        remoteAudio ??= new Audio();
        remoteAudio.autoplay = true;
        remoteAudio.muted = store.getState().audio.isSpeakerMuted;
        remoteAudio.srcObject = e.streams[0];
        remoteAudio.play().catch(() => {});
    };
    return pc;
}
export function formatCallDuration(seconds: number): string {
    const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
    const secs = (seconds % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
}
function saveCallLog() {
    const { status, peerUsername, callStartedAt, isVideoCall } = store.getState().audio;
    if (!isCaller || !peerUsername) return;
    const duration = status === "connected" && callStartedAt
        ? formatCallDuration(Math.max(0, Math.floor((Date.now() - callStartedAt) / 1000)))
        : undefined;
    const text = encodeMessage(duration ? { t: "call", status: "connected", duration, isVideo: isVideoCall } : { t: "call", status: "missed", isVideo: isVideoCall });
    sendJsonMessage({
        action: "onchat",
        data: {
            event: "SEND_CHAT",
            data: {
                type: "people",
                to: peerUsername,
                mes: text
            }
        }
    });
    store.dispatch(addMessage({
        conversationId: getConversationId(peerUsername, 0),
        message: {
            id: crypto.randomUUID(),
            senderId: localStorage.getItem("username") || "me",
            text,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            date: new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10),
            isMe: true,
        },
    }));
}
function resetCall() {
    saveCallLog();
    stopSpeakingCheck();
    pc?.close();
    pc = null;
    localStream?.getTracks().forEach((t) => t.stop());
    localStream = null;
    remoteStream = null;
    streamListener?.({ local: null, remote: null });
    if (remoteAudio) {
        remoteAudio.srcObject = null;
        remoteAudio.muted = false;
    }
    pendingIce = [];
    chunkBuffers.clear();
    isCaller = false;
    hasAccepted = false;
    store.dispatch(endCall());
}
export function initiateCall(peerUsername: string, isVideo = false) {
    if (store.getState().audio.status !== "idle") return;
    isCaller = true;
    store.dispatch(setVideoCall(isVideo));
    sendSignal(peerUsername, { type: "call-request", isVideo });
    store.dispatch(startCall(peerUsername));
}
export function acceptCall() {
    const {status, peerUsername} = store.getState().audio;
    if (!peerUsername || status !== "incoming" || hasAccepted) return;
    hasAccepted = true;
    sendSignal(peerUsername, {type: "call-accept"});
}
export function hangupCall() {
    const { peerUsername } = store.getState().audio;
    if (peerUsername) sendSignal(peerUsername, { type: "call-end" });
    resetCall();
}
export function toggleCallMute() {
    store.dispatch(toggleMute());
    const { isMuted } = store.getState().audio;
    localStream?.getAudioTracks().forEach((track) => {
        track.enabled = !isMuted;
    });
}
export function toggleCallSpeaker() {
    store.dispatch(toggleSpeakerMute());
    const { isSpeakerMuted } = store.getState().audio;
    if (remoteAudio) {
        remoteAudio.muted = isSpeakerMuted;
    }
}
export function toggleCallCamera() {
    store.dispatch(toggleCameraOff());
    const { isCameraOff } = store.getState().audio;
    localStream?.getVideoTracks().forEach((track) => {
        track.enabled = !isCameraOff;
    });
}
export function handleCallSignal(fromUser: string, rawMessage: string) {
    if (!isCallSignal(rawMessage)) return Promise.resolve();
    signalQueue = signalQueue
        .then(() => processCallSignal(fromUser, rawMessage))
        .catch((err) => console.error("Lỗi xử lý tín hiệu:", err));
    return signalQueue;
}
async function processCallSignal(fromUser: string, rawMessage: string) {
    let signal = JSON.parse(rawMessage.slice(CALL_SIGNAL_PREFIX.length));
    if (signal.type === "chunk") {
        const entry = chunkBuffers.get(signal.id) ?? { parts: new Array(signal.n), count: 0 };
        chunkBuffers.set(signal.id, entry);
        if (entry.parts[signal.i] === undefined) { entry.parts[signal.i] = signal.d; entry.count++; }
        if (entry.count < signal.n) return;
        chunkBuffers.delete(signal.id);
        signal = JSON.parse(entry.parts.join(""));
    }
    const { status, peerUsername } = store.getState().audio;
    if (signal.type === "call-request") {
        if (status !== "idle") {
            sendSignal(fromUser, { type: "call-busy" });
            return;
        }
        pendingIce = [];
        chunkBuffers.clear();
        hasAccepted = false;
        store.dispatch(setVideoCall(Boolean(signal.isVideo)));
        store.dispatch(receiveCall(fromUser));
        return;
    }
    if (!peerUsername || peerUsername.trim().toLowerCase() !== fromUser.trim().toLowerCase()) return;
    if (signal.type === "call-busy") {
        resetCall();
        window.alert(`${fromUser} đang trong cuộc gọi khác.`);
    } else if (signal.type === "call-accept") {
        if (pc || store.getState().audio.status !== "calling") return;
        const conn = await createPeer(fromUser);
        if (!conn) return;
        const offer = await conn.createOffer();
        await conn.setLocalDescription(offer);
        sendSignal(fromUser, { type: "offer", sdp: offer });
    } else if (signal.type === "offer") {
        const conn = await createPeer(fromUser);
        if (!conn) return;
        await conn.setRemoteDescription(signal.sdp);
        for (const c of pendingIce) await conn.addIceCandidate(c);
        pendingIce = [];
        const answer = await conn.createAnswer();
        await conn.setLocalDescription(answer);
        sendSignal(fromUser, { type: "answer", sdp: answer });
        store.dispatch(callConnected());
    } else if (signal.type === "answer" && pc) {
        await pc.setRemoteDescription(signal.sdp);
        for (const c of pendingIce) await pc.addIceCandidate(c);
        pendingIce = [];
        store.dispatch(callConnected());
    } else if (signal.type === "ice") {
        if (pc?.remoteDescription) await pc.addIceCandidate(signal.candidate);
        else pendingIce.push(signal.candidate);
    } else if (signal.type === "call-end") {
        resetCall();
    }
}