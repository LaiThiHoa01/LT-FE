import "./UserInfo.css";
import defaultAvatar from "../../assets/woman_7185906.png";
import {useAppDispatch, useAppSelector} from "../../store/store.ts";
import {closeInfo} from "../../store/slices/chatSlice.ts";
import {sendOutRoom} from "../../services/roomService.ts";
import {parseMessage} from "../../utils/messageFormat.ts";
import {useState} from "react";
import MediaBox, {type MediaItem} from "./MediaBox.tsx";

export default function UserInfo() {
    const dispatch = useAppDispatch();
    const activeTarget = useAppSelector((state) => state.chat.activeTarget);
    const messagesByUser = useAppSelector((state) => state.chat.messagesByUser);

    const userName = activeTarget?.name || "User";
    const userImg = activeTarget?.img || defaultAvatar;
    const isRoom = activeTarget?.type === 1;
    const myUsername = localStorage.getItem("username");
    const ownerName = activeTarget?.owner;
    const members = activeTarget?.members || [];
    const isOwner = Boolean(isRoom && ownerName && myUsername && ownerName.trim().toLowerCase() === myUsername.trim().toLowerCase());
    const [previewMedia, setPreviewMedia] = useState<MediaItem | null>(null);
    const mediaItems = (activeTarget ? messagesByUser[activeTarget.id] || [] : [])
        .map((msg) => parseMessage(msg.text))
        .filter((payload): payload is MediaItem => payload?.t === 'img' || payload?.t === 'video');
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
        <>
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
                    {isRoom && ownerName && (
                        <span className="room-owner">Chủ phòng: {ownerName}</span>
                    )}
                </div>
                {isRoom && !isOwner && (
                    <div className="panel-quick-actions">
                        <button className="quick-btn danger" onClick={handleLeaveRoom}>
                            <i className="fa-solid fa-right-from-bracket"></i>
                            <span>Rời nhóm</span>
                        </button>
                    </div>
                )}
                {isRoom && members.length > 0 && (
                    <div className="panel-section">
                        <div className="section-title">
                            <span>Thành viên</span>
                            <span className="count">{members.length} người</span>
                        </div>
                        <div className="member-list">
                            {members.map((member) => (
                                <div key={member} className="member-item">
                                    <span>{member}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                <div className="panel-section">
                    <div className="section-title">
                        <span>Hình ảnh / Video</span>
                        <span className="count">{mediaItems.length} mục</span>
                    </div>
                    {mediaItems.length > 0 ? (
                        <div className="media-grid">
                            {mediaItems.map((item, idx) =>
                                item.t === 'img' ? (
                                    <img
                                        key={`${item.url}-${idx}`}
                                        src={item.url}
                                        alt={`Media ${idx + 1}`}
                                        loading="lazy"
                                        onClick={() => setPreviewMedia(item)}
                                    />
                                ) : (
                                    <div
                                        key={`${item.url}-${idx}`}
                                        className="media-video-thumb"
                                        onClick={() => setPreviewMedia(item)}
                                    >
                                        <video src={item.url} preload="metadata" muted />
                                        <i className="fa-solid fa-play media-play-icon"></i>
                                    </div>
                                )
                            )}
                        </div>
                    ) : (
                        <div className="empty-state">
                            <i className="fa-regular fa-image"></i>
                            <span>Chưa có ảnh hoặc video nào</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    <MediaBox media={previewMedia} onClose={() => setPreviewMedia(null)} />
    </>
    );
}
