import { useEffect, useRef, useState } from 'react';
import './AudioCallModal.css';
import defaultAvatar from '../../assets/woman_7185906.png';
import { useAppSelector } from '../../store/store';
import {acceptCall, formatCallDuration, hangupCall, startSpeakingCheck, stopSpeakingCheck, subscribeCallStreams, toggleCallCamera, toggleCallMute, toggleCallSpeaker} from '../../services/callService';

export default function AudioCallModal() {
    const { status, peerUsername,isMuted, isSpeakerMuted, isVideoCall, isCameraOff, callStartedAt } = useAppSelector((state) => state.audio);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [now, setNow] = useState(() => Date.now());
    const [streams, setStreams] = useState<{ local: MediaStream | null; remote: MediaStream | null }>({ local: null, remote: null });
    const localVideoRef = useRef<HTMLVideoElement>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);
    useEffect(() => {
        subscribeCallStreams(setStreams);
        return () => subscribeCallStreams(null);
    }, []);
    useEffect(() => {
        if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = streams.remote;
            remoteVideoRef.current.muted = isSpeakerMuted;
            if (streams.remote) void remoteVideoRef.current.play().catch(() => { });
        }
    }, [streams.remote, isSpeakerMuted, isVideoCall]);
    useEffect(() => {
        if (localVideoRef.current) localVideoRef.current.srcObject = streams.local;
    }, [streams.local, isVideoCall]);
    useEffect(() => {
        if (status !== 'connected' || !callStartedAt) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [status, callStartedAt]);
    useEffect(() => {
        if (status !== 'connected') {
            stopSpeakingCheck();
            setIsSpeaking(false);
            return;
        }
        startSpeakingCheck(setIsSpeaking);
        return () => {
            stopSpeakingCheck();
            setIsSpeaking(false);
        };
    }, [status]);
    const connectedDuration = callStartedAt
        ? formatCallDuration(Math.max(0, Math.floor((now - callStartedAt) / 1000)))
        : '00:00';
    const statusText =
        status === 'incoming' ? (isVideoCall ? 'Cuộc gọi video đến...' : 'Cuộc gọi đến...') : status === 'connected' ? connectedDuration : (isVideoCall ? 'Đang gọi video...' : 'Đang gọi...');
    return (
        <div className="audio-call-overlay">
            <div className={`audio-call-box ${isVideoCall ? 'video-mode' : ''}`}>
                <p className="audio-call-title">{isVideoCall ? 'Cuộc gọi video' : 'Cuộc gọi thoại'}</p>
                {isVideoCall && (
                    <div className="video-call-stage">
                        <video ref={remoteVideoRef} className="remote-video" autoPlay playsInline />
                        {!streams.remote && (
                        <div className="video-call-placeholder">
                            <div className={`audio-call-avatar ${isSpeaking && !isSpeakerMuted ? 'speaking' : ''}`}>
                                <img src={defaultAvatar} alt={peerUsername || 'Người dùng'} />
                            </div>
                            <h3 className="audio-call-name">{peerUsername || 'Người dùng'}</h3>
                            <p className="audio-call-status">{statusText}</p>
                        </div>
                        )}
                        {streams.remote && (
                            <div className="video-call-topbar">
                                <span>{peerUsername || 'Người dùng'}</span>
                                <span>{statusText}</span>
                            </div>
                        )}
                        {streams.local && <video ref={localVideoRef} className={`local-video ${isCameraOff ? 'cam-off' : ''}`} autoPlay playsInline muted />}
                    </div>
                )}
                <div className={`audio-call-avatar ${isSpeaking && !isSpeakerMuted ? 'speaking' : ''}`}>
                    <img src={defaultAvatar} alt={peerUsername || 'Người dùng'} />
                </div>
                <h3 className="audio-call-name">{peerUsername || 'Người dùng'}</h3>
                <p className="audio-call-status">{statusText}</p>
                <div className="audio-call-actions">
                    {status === 'incoming' ? (
                        <>
                            <button type="button" className="audio-call-btn accept" onClick={() => void acceptCall()} >
                                <i className={`fa-solid ${isVideoCall ? 'fa-video' : 'fa-phone'}`}></i>
                            </button>
                            <button type="button" className="audio-call-btn hangup" onClick={hangupCall}>
                                <i className="fa-solid fa-phone-slash"></i>
                            </button>
                        </>
                    ) : (
                        <>
                            <button type="button" className={`audio-call-btn ${isMuted ? 'active' : ''}`} onClick={toggleCallMute}>
                                <i className={`fa-solid ${isMuted ? 'fa-microphone-slash' : 'fa-microphone'}`}></i>
                            </button>
                            {isVideoCall && (
                                <button type="button" className={`audio-call-btn ${isCameraOff ? 'active' : ''}`} onClick={toggleCallCamera}>
                                    <i className={`fa-solid ${isCameraOff ? 'fa-video-slash' : 'fa-video'}`}></i>
                                </button>
                            )}
                            <button type="button" className={`audio-call-btn ${isSpeakerMuted ? 'active' : ''}`} onClick={toggleCallSpeaker}>
                                <i className={`fa-solid ${isSpeakerMuted ? 'fa-volume-xmark' : 'fa-volume-high'}`}></i>
                            </button>
                            <button type="button" className="audio-call-btn hangup" onClick={hangupCall} title="Kết thúc cuộc gọi">
                                <i className="fa-solid fa-phone-slash"></i>
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
