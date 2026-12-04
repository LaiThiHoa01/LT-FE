import { callConnected, endCall, receiveCall, startCall, toggleMute, toggleSpeakerMute,setVideoCall,toggleCameraOff } from "../store/slices/callSlice";
import { addMessage, getConversationId } from "../store/slices/chatSlice";
import { store } from "../store/store";
import { encodeMessage } from "../utils/messageFormat";
import { sendJsonMessage } from "./websocketService";

export const CALL_SIGNAL_PREFIX = "[CALL_SIGNAL]";
const RTC_CONFIG: RTCConfiguration = {
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};
let pc: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;
let remoteStream: MediaStream | null = null;
let remoteAudio: HTMLAudioElement | null = null;
let pendingIce: RTCIceCandidateInit[] = [];
let isCaller = false;
let speakingTimer: ReturnType<typeof setInterval> | null = null;
let streamListener: ((streams: { local: MediaStream | null; remote: MediaStream | null }) => void) | null = null;
export function subscribeCallStreams(listener: typeof streamListener) {
    streamListener = listener;
    listener?.({ local: localStream, remote: remoteStream });
}
export function startSpeakingCheck(onSpeaking: (speaking: boolean) => void) {
    stopSpeakingCheck();
    speakingTimer = setInterval(() => {
        const level = pc?.getReceivers()[0]?.getSynchronizationSources()[0]?.audioLevel ?? 0;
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
function sendSignal(to: string, payload: object) {
    sendJsonMessage({
        action: "onchat",
        data: {
            event: "SEND_CHAT",
            data: { type: "people", to, mes: CALL_SIGNAL_PREFIX + JSON.stringify(payload) },
        },
    });
}
async function createPeer(peerUsername: string) {
    const { isMuted, isVideoCall, isCameraOff } = store.getState().audio;
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: isVideoCall });
    } catch (err) {
        console.error("[Call] Lỗi mở thiết bị:", err);
        hangupCall();
        return null;
    }
    localStream.getAudioTracks().forEach((track) => {
        track.enabled = !isMuted;
    });
    localStream.getVideoTracks().forEach((track) => {
        track.enabled = !isCameraOff;
    });
    streamListener?.({ local: localStream, remote: remoteStream });
    pc = new RTCPeerConnection(RTC_CONFIG);

    localStream.getTracks().forEach((track) => pc!.addTrack(track, localStream!));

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
    const { status, peerUsername, callStartedAt } = store.getState().audio;
    if (!isCaller || !peerUsername) return;
    const duration = status === "connected" && callStartedAt
        ? formatCallDuration(Math.max(0, Math.floor((Date.now() - callStartedAt) / 1000)))
        : undefined;
    const text = encodeMessage(duration ? { t: "call", status: "connected", duration } : { t: "call", status: "missed" });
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
            date: new Date().toISOString().slice(0, 10),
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
    isCaller = false;
    store.dispatch(endCall());
}
export function initiateCall(peerUsername: string, isVideo = false) {
    isCaller = true;
    store.dispatch(setVideoCall(isVideo));
    sendSignal(peerUsername, { type: "call-request", isVideo });
    store.dispatch(startCall(peerUsername));
}
export function acceptCall() {
    const {peerUsername} = store.getState().audio;
    if (peerUsername) sendSignal(peerUsername, {type: "call-accept"});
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
export async function handleCallSignal(fromUser: string, rawMessage: string) {
    if (!isCallSignal(rawMessage)) return;
    const signal = JSON.parse(rawMessage.slice(CALL_SIGNAL_PREFIX.length));
    if (signal.type === "call-request") {
        store.dispatch(setVideoCall(Boolean(signal.isVideo)));
        store.dispatch(receiveCall(fromUser));
    } else if (signal.type === "call-accept") {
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