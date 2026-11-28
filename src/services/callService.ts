import { callConnected, endCall, receiveCall, startCall, toggleMute, toggleSpeakerMute } from "../store/slices/callSlice";
import { store } from "../store/store";
import { sendJsonMessage } from "./websocketService";

export const CALL_SIGNAL_PREFIX = "[CALL_SIGNAL]";
const RTC_CONFIG: RTCConfiguration = {
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};
let pc: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;
let remoteAudio: HTMLAudioElement | null = null;
let pendingIce: RTCIceCandidateInit[] = [];
let speakingTimer: ReturnType<typeof setInterval> | null = null;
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
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const { isMuted } = store.getState().audio;
    localStream.getAudioTracks().forEach((track) => {
        track.enabled = !isMuted;
    });
    pc = new RTCPeerConnection(RTC_CONFIG);

    localStream.getTracks().forEach((track) => pc!.addTrack(track, localStream!));

    pc.onicecandidate = (e) => {
        if (e.candidate) sendSignal(peerUsername, { type: "ice", candidate: e.candidate });
    };
    pc.ontrack = (e) => {
        remoteAudio ??= new Audio();
        remoteAudio.autoplay = true;
        remoteAudio.muted = store.getState().audio.isSpeakerMuted;
        remoteAudio.srcObject = e.streams[0];
        remoteAudio.play().catch(() => {});
    };
    return pc;
}
function resetCall() {
    stopSpeakingCheck();
    pc?.close();
    pc = null;
    localStream?.getTracks().forEach((t) => t.stop());
    localStream = null;
    if (remoteAudio) {
        remoteAudio.srcObject = null;
        remoteAudio.muted = false;
    }
    pendingIce = [];
    store.dispatch(endCall());
}
export function initiateCall(peerUsername: string) {
    sendSignal(peerUsername, { type: "call-request" });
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
export async function handleCallSignal(fromUser: string, rawMessage: string) {
    if (!isCallSignal(rawMessage)) return;
    const signal = JSON.parse(rawMessage.slice(CALL_SIGNAL_PREFIX.length));
    if (signal.type === "call-request") {
        store.dispatch(receiveCall(fromUser));
    } else if (signal.type === "call-accept") {
        const conn = await createPeer(fromUser);
        const offer = await conn.createOffer();
        await conn.setLocalDescription(offer);
        sendSignal(fromUser, { type: "offer", sdp: offer });
    } else if (signal.type === "offer") {
        const conn = await createPeer(fromUser);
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