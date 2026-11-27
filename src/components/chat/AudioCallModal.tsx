import './AudioCallModal.css';
import defaultAvatar from '../../assets/woman_7185906.png';
import { useAppSelector } from '../../store/store';
import { acceptCall, hangupCall } from '../../services/callService';

export default function AudioCallModal() {
    const { status, peerUsername } = useAppSelector((state) => state.audio);
    const statusText =
        status === 'incoming' ? 'Cuộc gọi đến...' : status === 'connected' ? 'Đang trong cuộc gọi' : 'Đang gọi...';
    return (
        <div className="audio-call-overlay">
            <div className="audio-call-box">
                <p className="audio-call-title">Cuộc gọi thoại</p>
                <div className="audio-call-avatar">
                    <img src={defaultAvatar} alt={peerUsername || 'Người dùng'} />
                </div>
                <h3 className="audio-call-name">{peerUsername || 'Người dùng'}</h3>
                <p className="audio-call-status">{statusText}</p>
                <div className="audio-call-actions">
                    {status === 'incoming' ? (
                        <>
                            <button type="button" className="audio-call-btn accept" onClick={() => void acceptCall()} >
                                <i className="fa-solid fa-phone"></i>
                            </button>
                            <button type="button" className="audio-call-btn hangup" onClick={hangupCall}>
                                <i className="fa-solid fa-phone-slash"></i>
                            </button>
                        </>
                    ) : (
                        <>
                            <button type="button" className="audio-call-btn" >
                                <i className="fa-solid fa-microphone"></i>
                            </button>
                            <button type="button" className="audio-call-btn" >
                                <i className="fa-solid fa-volume-high"></i>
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
