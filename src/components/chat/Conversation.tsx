import './chat.css'
import avatarImg from '../../assets/woman_7185906.png'
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import EmojiPicker from "emoji-picker-react";
import { useAppDispatch, useAppSelector } from '../../store/store';
import {addMessage, deleMessage, toggleInfo} from '../../store/slices/chatSlice';
import type { Message } from '../../types/chat';
import { sendChatMessage, sendGetPeopleMessages } from '../../services/chatService.ts';
import { initiateCall } from '../../services/callService.ts';
import { uploadMedia } from '../../services/mediaService.ts';
import {encodeMessage, getPreviewText, getSearchableText} from '../../utils/messageFormat.ts';
import MessageItem from './MessageItem.tsx';
import {saveIDDelete} from "../../utils/deleteMes.ts";
// import * as repl from "node:repl";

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

function findMatchedIds(list: Message[], query: string): string[] {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return [];
    return list
        .filter((msg) => getSearchableText(msg.text).toLowerCase().includes(keyword))
        .map((msg) => msg.id);
}

export default function Conversation() {
    const dispatch = useAppDispatch();
    const [showPicker, setShowPicker] = useState(false);
    const [inputText, setInputText] = useState("");
    const [isUploading, setIsUploading] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [matchIndex, setMatchIndex] = useState(0);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const [reply, setReply] = useState<Message | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);

    const activeConversationId = useAppSelector((state) => state.chat.activeConversationId);
    const users = useAppSelector((state) => state.chat.users);
    const messagesByUser = useAppSelector((state) => state.chat.messagesByUser);
    const isInfoOpen = useAppSelector((state)=> state.chat.isInfoOpen);
    const activeUser = users.find((u) => u.id === activeConversationId) || users[0];
    const currentUserName = activeUser?.name || "User";
    const currentUserImg = activeUser?.img ||  avatarImg;
    const messages = useMemo(
        () => (activeUser ? messagesByUser[activeUser.id] : []) || [],
        [activeUser, messagesByUser]
    );
    const matchedIds = useMemo(() => findMatchedIds(messages, searchQuery), [messages, searchQuery]);
    const activeMatchIndex = matchedIds.length > 0 ? Math.min(matchIndex, matchedIds.length - 1) : 0;
    const activeMatchId = isSearchOpen && matchedIds.length > 0 ? matchedIds[activeMatchIndex] : null;
    const searchCountText = !searchQuery.trim()
        ? ''
        : matchedIds.length > 0
            ? `${activeMatchIndex + 1}/${matchedIds.length}`
            : '0/0';

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };
    function addMark(mark: string) {
        const input = inputRef.current;
        if(!input||!inputText) return;
        const start = input.selectionStart??0;
        const end = input.selectionEnd??inputText.length;
        if (start === end) {
            setInputText(mark + inputText + mark);
            return;
        }
        const left = inputText.slice(0, start);
        const select = inputText.slice(start, end);
        const right = inputText.slice(end);
        setInputText(left+mark+select+mark+right);
    }
    useEffect(() => {
        if (!isSearchOpen) {
            scrollToBottom();
        }
    }, [messages, isSearchOpen]);

    useEffect(() => {
        if (isSearchOpen && activeMatchId) {
            messageRefs.current[activeMatchId]?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    }, [isSearchOpen, activeMatchId]);

    useEffect(() => {
        setIsSearchOpen(false);
        setSearchQuery("");
        setMatchIndex(0);
        setReply(null)
        if (activeUser?.name) {
            sendGetPeopleMessages(activeUser.name, 1, activeUser.type);
        }
    }, [activeUser?.id]);

    const dispatchAndSend = (rawText: string): boolean => {
        if(!rawText || !activeUser) return false;
        const isSent = sendChatMessage(activeUser.name, rawText, activeUser.type === 1 ? "room" : "people");
        const myUsername = localStorage.getItem("username") || "me";
        const newMessage: Message = {
            id: crypto.randomUUID(),
            senderId: myUsername,
            text: rawText,
            time: new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}),
            date: new Date().toISOString().slice(0, 10),
            isMe: true,
            status: isSent ? 'sent' : 'failed'
        };
        dispatch(addMessage({
            conversationId: activeUser.id,
            message: newMessage
        }));
        return isSent;
    };

    const handleDelete = (message: Message) => {
        if(!activeUser) return;
        const username = localStorage.getItem("username");
        if(!username) return;
        const confirm = window.confirm("Tin nhắn này chỉ xóa ở phía bạn. Bạn có muốn tiếp tục ?")
        if(!confirm) return;
        saveIDDelete(username, activeUser.id, message.id);
        dispatch(deleMessage({
            conversationID : activeUser.id,
            messageID: message.id,
        }))
    }

    const sendMessage = () => {
        const text = inputText.trim();
        if (!text || !activeUser) return;
        const rawMess = reply? encodeMessage({
            t:'reply',
            toId: reply.id,
            toUser: String(reply.senderId),
            quote: getPreviewText(reply.text),
            text,
        }): encodeMessage({
            t:'rich',
            markdown:text,
        });
        if (dispatchAndSend(rawMess)) {
            setInputText("");
            setShowPicker(false);
            setReply(null);
        }
    };

    const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || !activeUser) return;

        setIsUploading(true);
        try {
            const media = await uploadMedia(file);
            dispatchAndSend(encodeMessage({ t: media.type, url: media.url }));
        } catch (error) {
            window.alert(error instanceof Error ? error.message : 'Tải tệp thất bại');
        } finally {
            setIsUploading(false);
        }
    };

    const handleSearchChange = (value: string) => {
        const nextMatches = findMatchedIds(messages, value);
        setSearchQuery(value);
        setMatchIndex(nextMatches.length > 0 ? nextMatches.length - 1 : 0);
    };

    const toggleSearch = () => {
        if (isSearchOpen) {
            setIsSearchOpen(false);
            setSearchQuery("");
            setMatchIndex(0);
        } else {
            setIsSearchOpen(true);
        }
    };

    const goPrevMatch = () => setMatchIndex((prev) => (prev - 1 + matchedIds.length) % matchedIds.length);
    const goNextMatch = () => setMatchIndex((prev) => (prev + 1) % matchedIds.length);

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
                        <button
                            type="button"
                            className={`info-toggle-btn ${isSearchOpen ? "active" : ""}`}
                            onClick={toggleSearch}
                        >
                            <i className="fa-solid fa-magnifying-glass"></i>
                        </button>
                        <button type="button" className={`info-toggle-btn ${isInfoOpen ? "active" : ""}`} onClick={()=> dispatch(toggleInfo())}
                            title="Thông tin hội thoại">
                            <i className="fa-solid fa-circle-info"></i>
                        </button>
                    </div>
                </div>
                {isSearchOpen && (
                    <div className="message-search-bar">
                        <i className="fa-solid fa-magnifying-glass search-bar-icon"></i>
                        <input
                            type="text"
                            className="message-search-input"
                            placeholder="Tìm kiếm tin nhắn trong chat..."
                            value={searchQuery}
                            autoFocus
                            onChange={(e) => handleSearchChange(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                    toggleSearch();
                                } else if (e.key === 'Enter' && matchedIds.length > 0) {
                                    e.preventDefault();
                                    if (e.shiftKey) goPrevMatch();
                                    else goNextMatch();
                                }
                            }}
                        />
                        {searchCountText && <span className="search-match-count">{searchCountText}</span>}
                        <button type="button" className="search-nav-btn" onClick={goPrevMatch} disabled={matchedIds.length === 0}>
                            <i className="fa-solid fa-chevron-up"></i>
                        </button>
                        <button type="button" className="search-nav-btn" onClick={goNextMatch} disabled={matchedIds.length === 0}>
                            <i className="fa-solid fa-chevron-down"></i>
                        </button>
                        <button type="button" className="search-nav-btn" onClick={toggleSearch} title="Đóng">
                            <i className="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                )}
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
                                <MessageItem
                                    msg={msg}
                                    isRoom={activeUser.type === 1}
                                    isHighlighted={activeMatchId === msg.id}
                                    itemRef={(el) => { messageRefs.current[msg.id] = el; }}
                                    onReply={setReply}
                                    onDelete={handleDelete}
                                />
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
                {
                    reply && (
                        <div className="reply-banner">
                            <span>
                                Đang trả lời <strong>{reply.senderId}</strong>
                            </span>
                            <button type="button" onClick={()=> setReply(null)}>X</button>
                        </div>
                    )
                }
                <div className="reply">
                    <div className="emojis" onClick={() => setShowPicker(!showPicker)}>
                        <i className="fa-regular fa-face-grin"></i>
                    </div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*"
                        hidden
                        onChange={handleFileChange}
                    />
                    <button
                        type="button"
                        className="media-upload-btn"
                        title={isUploading ? 'Đang tải lên...' : 'Gửi ảnh hoặc video'}
                        disabled={isUploading}
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <i className={isUploading ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-photo-film'}></i>
                    </button>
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
        </>
    )
}
