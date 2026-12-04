import type { Message } from '../../types/chat';
import { parseMessage } from '../../utils/messageFormat';
import ReactMarkdown from 'react-markdown';

interface MessageItemProps {
    msg: Message;
    isRoom: boolean;
    isHighlighted?: boolean;
    itemRef?: (el: HTMLDivElement | null) => void;
    onReply?: (msg: Message) => void;
    onDelete?: (msg: Message) => void;
}

export default function MessageItem({ msg, isRoom, isHighlighted = false, itemRef, onReply,onDelete, }: MessageItemProps) {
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
            ) : payload?.t == 'rich'?(
                <div className="mess-text">
                    <ReactMarkdown>{payload.markdown}</ReactMarkdown>
                </div>
            ): payload?.t === 'reply' ? (
                <>
                <div className="reply-quote">
                    {/*<strong>{payload.toUser}</strong>*/}
                    <ReactMarkdown>{payload.quote}</ReactMarkdown>
                </div>
                <div className="mess-text">
                    <ReactMarkdown>{payload.text}</ReactMarkdown>
                </div>
                </>
            ): (
                <div className="mess-text">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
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
