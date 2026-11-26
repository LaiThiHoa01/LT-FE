import './AudioCallModal.css';
import defaultAvatar from '../../assets/woman_7185906.png';

export default function AudioCallModal() {
    return (
        <div className="audio-call-overlay">
            <div className="audio-call-box">
                <p className="audio-call-title">Cuộc gọi thoại</p>
                <div className="audio-call-avatar">
                    <img src={defaultAvatar} alt="Người dùng" />
                </div>
                <h3 className="audio-call-name">Người dùng</h3>
                <p className="audio-call-status">Đang gọi...</p>
                <div className="audio-call-actions">
                    <button type="button" className="audio-call-btn" >
                        <i className="fa-solid fa-microphone"></i>
                    </button>
                    <button type="button" className="audio-call-btn" >
                        <i className="fa-solid fa-volume-high"></i>
                    </button>
                    <button type="button" className="audio-call-btn hangup">
                        <i className="fa-solid fa-phone-slash"></i>
                    </button>
                </div>
            </div>
        </div>
    );
}
