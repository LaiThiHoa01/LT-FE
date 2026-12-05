import type { Message } from '../../types/chat';
import { parseMessage } from '../../utils/messageFormat';
// import ReactMarkdown from 'react-markdown';
import DOMPurify from 'dompurify';

interface MessageItemProps {
    msg: Message;
    isRoom: boolean;
    isHighlighted?: boolean;
    itemRef?: (el: HTMLDivElement | null) => void;
    onCallback?: () => void;
    onReply?: (msg: Message) => void;
    onDelete?: (msg: Message) => void;
}

export default function MessageItem({ msg, isRoom, isHighlighted = false, itemRef, onReply,onDelete,onCallback }: MessageItemProps) {
    const payload = parseMessage(msg.text);
    if (payload?.t === 'call') {
        const isMissed = payload.status === 'missed';
        const title = isMissed
            ? (msg.isMe ? 'Đã nhỡ cuộc gọi' : 'Cuộc gọi nhỡ')
            : 'Cuộc gọi';
        const metaText = !isMissed && payload.duration ? payload.duration : 'Cuộc gọi thoại';

        return (
            <div ref={itemRef} className={`call-log-card ${msg.isMe ? 'my-call' : 'other-call'}${isHighlighted ? ' message-highlight' : ''}`}>
                <div className={`call-log-title ${isMissed && !msg.isMe ? 'missed' : ''}`}>{title}</div>
                <div className="call-log-meta">
                    <span className="call-log-icon-wrap">
                        <i className="fa-solid fa-phone call-log-phone"></i>
                        <i className={`fa-solid ${msg.isMe ? 'fa-arrow-up' : 'fa-arrow-down'} call-log-arrow ${isMissed ? 'missed' : 'ok'}`}></i>
                    </span>
                    <span>{metaText}</span>
                </div>
                <div className="call-log-divider" />
                <button type="button" className="call-log-callback" onClick={onCallback}>Gọi lại</button>
            </div>
        );
    }
    const bubbleClass = `${msg.isMe ? 'message my-message' : 'message-receive other-message'}${isHighlighted ? ' message-highlight' : ''}`;

    return (
        <div ref={itemRef} className={bubbleClass}>
            {!msg.isMe && isRoom && (
                <div className="sender-name">{msg.senderId}</div>
            )}
            {payload?.t === 'img' ? (
                <a href={payload.url} target="_blank" rel="noreferrer" className="chat-media-link">
                    <img src={payload.url} alt="Hình ảnh" className="chat-media-img" loading="lazy" />
                </a>
            ) : payload?.t === 'video' ? (
                <video src={payload.url} controls preload="metadata" className="chat-media-video" />
            ) : payload?.t == 'rich'?(
                <div className="mess-text">
                    {payload.html
                        ? <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(payload.html) }} />
                        : payload.text}
                </div>
            ): payload?.t === 'reply' ? (
                <>
                <div className="reply-quote">
                    {/*<strong>{payload.toUser}</strong>*/}
                    {payload.quote}
                </div>
                <div className="mess-text">
                    {payload.html
                        ? <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(payload.html) }} />
                        : payload.text}
                </div>
                </>
            ): (
                <div className="mess-text">
                    {msg.text}
                </div>
            )}
            <button type="button" className="reply-btn" title="Trả lời" onClick={()=> onReply?.(msg)}>
                <i className="fa-solid fa-quote-left" aria-hidden="true"></i>
            </button>
            <div className="time-send">
                {msg.time}
                {msg.status === 'failed' && <span className="msg-failed">(Gửi thất bại)</span>}
            </div>
            <button type="button" className="reply-btn delete-btn" title="Xóa ở phía tôi" onClick={()=> onDelete?.(msg)}>
                <i className="fa-regular fa-trash-can" aria-hidden="true"> </i>
            </button>
        </div>
    );
}
