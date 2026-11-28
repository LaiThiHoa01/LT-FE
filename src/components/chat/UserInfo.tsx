import "./UserInfo.css";
import defaultAvatar from "../../assets/woman_7185906.png";
import {useAppDispatch, useAppSelector} from "../../store/store.ts";
import {closeInfo} from "../../store/slices/chatSlice.ts";
import {sendOutRoom} from "../../services/roomService.ts";
import {parseMessage} from "../../utils/messageFormat.ts";

export default function UserInfo() {
    const dispatch = useAppDispatch();
    const activeTarget = useAppSelector((state) => state.chat.activeTarget);
    const messagesByUser = useAppSelector((state) => state.chat.messagesByUser);

    const userName = activeTarget?.name || "User";
    const userImg = activeTarget?.img || defaultAvatar;
    const isRoom = activeTarget?.type === 1;
    const mediaImages = (activeTarget ? messagesByUser[activeTarget.id] || [] : [])
        .map((msg) => parseMessage(msg.text))
        .filter((payload): payload is { t: 'img'; url: string } => payload?.t === 'img');
    const handleLeaveRoom = () => {
        if (!activeTarget) return;
        const confirmLeave = window.confirm(`Bạn có chắc muốn rời nhóm "${activeTarget.name}" không?`);
        if (confirmLeave) {
            const isSent = sendOutRoom(activeTarget.name);
            if (!isSent) {
                window.alert("Đã xảy ra lỗi kết nối !");
            }
        }
    };
    return (
        <div className="chat-info-panel">
            <div className="panel-header">
                <h3>Thông tin hội thoại</h3>
                <button className="panel-close-btn" onClick={()=> dispatch(closeInfo())} title="Đóng">
                    <i className="fa-solid fa-xmark"></i>
                </button>
            </div>
            <div className="panel-body">
                <div className="panel-profile">
                    {isRoom ? (
                        <div className="room-avatar-big">
                            <i className="fa-solid fa-users"></i>
                        </div>
                    ) : (
                        <img src={userImg} alt={userName} className="big-avatar"/>
                    )}
                    <h4 className="profile-name">{userName}</h4>
                    <span className={`profile-status ${isRoom ? "" : (activeTarget?.isOnline ? "online" : "offline")}`}>
                        {isRoom ? "Nhóm trò chuyện" : (activeTarget?.isOnline?"Đang hoạt động":"Không hoạt động")}
                    </span>
                </div>
                <div className="panel-quick-actions">
                    <button className="quick-btn">
                        <i className="fa-regular fa-bell-slash"></i>
                        <span>Tắt thông báo</span>
                    </button>
                    {isRoom ? (
                        <button className="quick-btn danger" onClick={handleLeaveRoom}>
                            <i className="fa-solid fa-right-from-bracket"></i>
                            <span>Rời nhóm</span>
                        </button>
                        ) : (
                        <button className="quick-btn danger">
                            <i className="fa-solid fa-ban"></i>
                            <span>Chặn tin nhắn</span>
                        </button>)}
                </div>
                <div className="panel-section">
                    <div className="section-title">
                        <span>Hình ảnh / Media</span>
                        <span className="count">{mediaImages.length} ảnh</span>
                    </div>
                    {mediaImages.length > 0 ? (
                        <div className="media-grid">
                            {mediaImages.map((item, idx) => (
                                <a key={`${item.url}-${idx}`} href={item.url} target="_blank" rel="noreferrer">
                                    <img src={item.url} alt={`Media ${idx + 1}`} loading="lazy" />
                                </a>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-state">
                            <i className="fa-regular fa-image"></i>
                            <span>Chưa có hình ảnh nào</span>
                        </div>
                    )}
                </div>
                <div className="panel-section">
                    <div className="section-title">
                        <span>Tài liệu đã chia sẻ</span>
                        <span className="count">0 file</span>
                    </div>
                    <div className="empty-state">
                        <i className="fa-regular fa-folder-open"></i>
                        <span>Chưa có tài liệu nào</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
