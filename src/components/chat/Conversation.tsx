import './chat.css'
import avatarImg from '../../assets/woman_7185906.png'
import { useEffect, useRef, useState } from "react";
import EmojiPicker from "emoji-picker-react";
import { useAppDispatch, useAppSelector } from '../../store/store';
import {addMessage, toggleInfo} from '../../store/slices/chatSlice';
import type { Message } from '../../types/chat';
import { sendChatMessage, sendGetPeopleMessages } from '../../services/chatService.ts';
import { initiateCall } from '../../services/callService.ts';
import ReactMarkdown from "react-markdown";

const DAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
function getDateLabel(dateStr: string): string {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    if (!dateStr || dateStr === todayStr) return 'Hôm nay';
    if (dateStr === yesterdayStr) return 'Hôm qua';
    const d = new Date(dateStr);
    return `${DAYS_VI[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export default function Conversation() {
    const dispatch = useAppDispatch();
    const [showPicker, setShowPicker] = useState(false);
    const [inputText, setInputText] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const activeConversationId = useAppSelector((state) => state.chat.activeConversationId);
    const users = useAppSelector((state) => state.chat.users);
    const messagesByUser = useAppSelector((state) => state.chat.messagesByUser);
    const isInfoOpen = useAppSelector((state)=> state.chat.isInfoOpen);
    const activeUser = users.find((u) => u.id === activeConversationId) || users[0];
    const currentUserName = activeUser?.name || "User";
    const currentUserImg = activeUser?.img ||  avatarImg;
    const messages = (activeUser ? messagesByUser[activeUser.id] : []) || [];
    const inputRef = useRef<HTMLInputElement>(null);
    const [reply, setReply] = useState<Message|null>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };
    function addMark(mark: string) {
        const input = inputRef.current;
        if(!input||!inputText) return;
        const start = input.selectionStart??0;
        const end = input.selectionEnd??inputText.length;
        if(start==end) {
            setInputText(mark+inputText+mark);
            return;
        }
        const left = inputText.slice(0,start);
        const select = inputText.slice(start,end);
        const right = inputText.slice(end);
        setInputText(left+mark+select+mark+right);
    }
    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        if (activeUser?.name) {
            sendGetPeopleMessages(activeUser.name, 1, activeUser.type);
        }
    }, [activeUser?.id]);

    const sendMessage = () => {
        const text = inputText.trim();
        if(text && activeUser){
            const message = reply? `> ${reply.text} \n\n ${text}` : text;
            const isSent = sendChatMessage(activeUser.name, message, activeUser.type === 1 ? "room" : "people");
            const myUsername = localStorage.getItem("username") || "me";
            const newMessage: Message = {
                id: crypto.randomUUID(),
                senderId: myUsername,
                text: message,
                time: new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}),
                date: new Date().toISOString().slice(0, 10),
                isMe: true,
                status: isSent ? 'sent' : 'failed'
            };
            dispatch(addMessage({
                conversationId: activeUser.id,
                message: newMessage
            }));
            if (isSent) {
                setInputText("");
                setReply(null);
            };
        }
    }

    const sendEmoji = (emoji: any) => {
        setInputText(prev => prev + emoji.emoji);
    };

    if (!activeUser) {
        return (
            <div className="conversation" >
                <p>Chọn một người để bắt đầu trò chuyện</p>
            </div>
        );
    }
    return (
        <>
            <div className="conversation">
                <div className="heading">
                    <div className="heading-left">
                        <div className={`heading-avatar ${activeUser.type === 1 ? "card-avatar-box room-avatar" : ""}`}>
                            {activeUser?.type === 1 ? (
                                <div className="room-icon-placeholder">
                                    <i className="fa-solid fa-users"></i>
                                </div>) : (<img src={currentUserImg} alt="" />)}
                        </div>
                        <div className="heading-text">
                            {currentUserName}
                        </div>
                    </div>
                    <div className="heading-right">
                        {activeUser.type === 0 && (
                            <button type="button" className="info-toggle-btn" onClick={() => initiateCall(activeUser.name)}>
                                <i className="fa-solid fa-phone"></i>
                            </button>
                        )}
                        <button className={`info-toggle-btn ${isInfoOpen ? "active" : ""}`} onClick={()=> dispatch(toggleInfo())}
                            title="Thông tin hội thoại">
                            <i className="fa-solid fa-circle-info"></i>
                        </button>
                    </div>
                </div>
                <div className="message-list">
                    {messages.map((msg, idx) => {
                        const showSeparator = idx === 0 || msg.date !== messages[idx - 1].date;
                        return (
                            <div key={msg.id}>
                                {showSeparator && (
                                    <div className="date-separator">
                                        <span>{getDateLabel(msg.date || '')}</span>
                                    </div>
                                )}
                                <div className={msg.isMe ? "message my-message" : "message-receive other-message"}>
                                    {!msg.isMe && activeUser?.type === 1 && (
                                        <div style={{ fontSize: '11px', fontWeight: 600, color: '#0068ff', marginBottom: '2px' }}>
                                            {msg.senderId}
                                        </div>
                                    )}
                                    <div className="mess-text">
                                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                                    </div>
                                    <button type="button" className="reply-btn" title="Trả lời" aria-label="Trả lời tin nhắn" onClick={()=> setReply(msg)}><i className="fa-solid fa-quote-left" aria-hidden="true"></i></button>
                                    <div className="time-send"> {msg.time}{msg.status === 'failed' && <span style={{ color: '#ef4444', marginLeft: '6px' }}>(Gửi thất bại)</span>}</div>
                                </div>
                            </div>
                        );
                    })}
                    <div className="call-log-card my-call">
                        <div className="call-log-title">Cuộc gọi</div>
                            <div className="call-log-meta">
                                <span className="call-log-icon-wrap">
                                    <i className="fa-solid fa-phone call-log-phone"></i>
                                    <i className="fa-solid fa-arrow-up call-log-arrow ok"></i>
                                </span>
                                <span>02:15</span>
                            </div>
                        <div className="call-log-divider" />
                        <button type="button" className="call-log-callback">Gọi lại</button>
                    </div>
                    <div className="call-log-card other-call">
                        <div className="call-log-title missed">Cuộc gọi nhỡ</div>
                            <div className="call-log-meta">
                                <span className="call-log-icon-wrap">
                                    <i className="fa-solid fa-phone call-log-phone"></i>
                                    <i className="fa-solid fa-arrow-down call-log-arrow missed"></i>
                                </span>
                                <span>Cuộc gọi thoại</span>
                            </div>
                        <div className="call-log-divider" />
                        <button type="button" className="call-log-callback">Gọi lại</button>
                    </div>
                    <div className="call-log-card my-call">
                        <div className="call-log-title">Đã nhỡ cuộc gọi</div>
                            <div className="call-log-meta">
                                <span className="call-log-icon-wrap">
                                    <i className="fa-solid fa-phone call-log-phone"></i>
                                    <i className="fa-solid fa-arrow-up call-log-arrow missed"></i>
                                </span>
                                <span>Cuộc gọi thoại</span>
                            </div>
                        <div className="call-log-divider" />
                        <button type="button" className="call-log-callback">Gọi lại</button>
                    </div>
                    <div ref={messagesEndRef} />
                </div>
                {showPicker && (
                    <div className="emoji-picker">
                        <EmojiPicker width={300} height={350} onEmojiClick={sendEmoji} />
                    </div>
                )}
                <div className="reply-area">
                    {reply&&(
                            <div className="reply-banner">
                                <span>Đang trả lời <strong>{reply.senderId}</strong></span>
                                <button type="button" onClick={()=> setReply(null)} aria-label="Huy tra loi">X</button>
                            </div>
                        )
                    }
                <div className="reply">
                    <div className="emojis" onClick={() => setShowPicker(!showPicker)}>
                        <i className="fa-regular fa-face-grin"></i>
                    </div>
                    <button type="button" className="btn-Mark" onClick={()=> addMark("**")}><strong>B</strong></button>
                    <button type="button" className="btn-Mark" onClick={()=> addMark("*")}><strong>I</strong></button>
                    <div className="reply-main">
                        <label>
                            <input  ref={inputRef} className="form-control" type="text" placeholder="Type your message here" value={inputText} onChange={(e) => setInputText(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            sendMessage();
                                        }
                                    }} ></input>
                        </label>
                    </div>
                    <div className="reply-send" onClick={sendMessage}>
                        <i className="fa-regular fa-paper-plane"></i>
                    </div>
                </div>
                </div>
            </div>
        </>
    )
}
