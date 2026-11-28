import type { Message } from '../../types/chat';
import { parseMessage } from '../../utils/messageFormat';

interface MessageItemProps {
    msg: Message;
    isRoom: boolean;
    isHighlighted?: boolean;
    itemRef?: (el: HTMLDivElement | null) => void;
}

export default function MessageItem({ msg, isRoom, isHighlighted = false, itemRef }: MessageItemProps) {
    const payload = parseMessage(msg.text);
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
            ) : (
                <span>{msg.text}</span>
            )}
            <div className="time-send">
                {msg.time}
                {msg.status === 'failed' && <span className="msg-failed">(Gửi thất bại)</span>}
            </div>
        </div>
    );
}
