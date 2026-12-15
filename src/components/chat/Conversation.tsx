import './chat.css'
import avatarImg from '../../assets/woman_7185906.png'
import {type ChangeEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import EmojiPicker from "emoji-picker-react";
import { useAppDispatch, useAppSelector } from '../../store/store';
import {addMessage, deleMessage, toggleInfo} from '../../store/slices/chatSlice';
import type { Message } from '../../types/chat';
import { getVNDate, sendChatMessage, sendGetPeopleMessages } from '../../services/chatService.ts';
import { initiateCall } from '../../services/callService.ts';
import { startRecording, stopRecording, uploadMedia } from '../../services/mediaService.ts';
import {encodeMessage, getPreviewText, getSearchableText} from '../../utils/messageFormat.ts';
import MessageItem from './MessageItem.tsx';
import MediaBox, {type MediaItem} from "./MediaBox.tsx";
import {saveIDDelete} from "../../utils/deleteMes.ts";
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import  { formats } from "./EditorToolbar.tsx";
// import * as repl from "node:repl";

const DAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
function textHtml (text: string):string{
    const txt = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
    return txt ? `<p>${txt}</p>` : "";
}
function getDateLabel(dateStr: string): string {
    const todayStr = getVNDate();
    const yesterdayStr = getVNDate(new Date(Date.now() - 86400000));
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
    const [inputHtml, setInputHtml] = useState("");
    const [isUploading, setIsUploading] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [isSendingVoice, setIsSendingVoice] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [matchIndex, setMatchIndex] = useState(0);
    const [page, setPage] = useState(1);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messageListRef = useRef<HTMLDivElement>(null);
    const prevHeightRef = useRef(0);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const [reply, setReply] = useState<Message | null>(null);
    const [previewMedia, setPreviewMedia] = useState<MediaItem | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const pickerRef = useRef<HTMLDivElement>(null);
    const emojiBtnRef = useRef<HTMLDivElement>(null);
    const [showToolbar, setShowToolbar] = useState(false);
    const quillRef = useRef<ReactQuill | null>(null);
    const savedRangeRef = useRef<{ index: number; length: number } | null>(null);
    const applyFormat = useCallback((format: string, value: string | false) => {
        const editor = quillRef.current?.getEditor();
        const range = savedRangeRef.current;
        if (!editor||!range) return;
        if (range.length > 0) {
            editor.formatText(range.index, range.length, format, value, "user");
        } else {
            editor.setSelection(range.index, 0, "silent");
            editor.format(format, value, "user");
        }
    }, []);
    const quillModules = useMemo(() => ({
        toolbar: [
            [{ font: ["arial", "comic-sans", "courier-new", "georgia", "helvetica", "lucida"] }],
            [{ size: ["extra-small", "small", "medium", "large"] }],
            ["bold", "italic", "underline", "strike"],
            [{ color: [] }, { background: [] }],
            ["link"]
        ]
    }), [applyFormat]);

    const activeConversationId = useAppSelector((state) => state.chat.activeConversationId);
    const users = useAppSelector((state) => state.chat.users);
    const messagesByUser = useAppSelector((state) => state.chat.messagesByUser);
    const hasMoreByUser = useAppSelector((state) => state.chat.hasMoreByUser);
    const isInfoOpen = useAppSelector((state)=> state.chat.isInfoOpen);
    const isInCall = useAppSelector((state) => state.audio.status !== 'idle');
    const activeUser = users.find((u) => u.id === activeConversationId) || users[0];
    const currentUserName = activeUser?.name || "User";
    const currentUserImg = activeUser?.img ||  avatarImg;
    const messages = useMemo(
        () => (activeUser ? messagesByUser[activeUser.id] : []) || [],
        [activeUser, messagesByUser]
    );
    const hasMore = activeUser ? Boolean(hasMoreByUser[activeUser.id]) : false;
    const matchedIds = useMemo(() => findMatchedIds(messages, searchQuery), [messages, searchQuery]);
    const activeMatchIndex = matchedIds.length > 0 ? Math.min(matchIndex, matchedIds.length - 1) : 0;
    const activeMatchId = isSearchOpen && matchedIds.length > 0 ? matchedIds[activeMatchIndex] : null;
    const searchCountText = !searchQuery.trim()
        ? ''
        : matchedIds.length > 0
            ? `${activeMatchIndex + 1}/${matchedIds.length}`
            : '0/0';

    const scrollToBottom = () => {
        const el = messageListRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    };
    // function addMark(mark: string) {
    //     const input = inputRef.current;
    //     if(!input||!inputText) return;
    //     const start = input.selectionStart??0;
    //     const end = input.selectionEnd??inputText.length;
    //     if (start === end) {
    //         setInputText(mark + inputText + mark);
    //         return;
    //     }
    //     const left = inputText.slice(0, start);
    //     const select = inputText.slice(start, end);
    //     const right = inputText.slice(end);
    //     setInputText(left+mark+select+mark+right);
    // }
    const handleMessageScroll = () => {
        const el = messageListRef.current;
        if (!el || !activeUser || !hasMore || prevHeightRef.current > 0 || el.scrollTop > 60) return;
        const nextPage = page + 1;
        if (sendGetPeopleMessages(activeUser.name, nextPage, activeUser.type)) {
            prevHeightRef.current = el.scrollHeight;
            setPage(nextPage);
        }
    };

    const lastMessageId = messages[messages.length - 1]?.id;
    useLayoutEffect(() => {
        const el = messageListRef.current;
        if (el && prevHeightRef.current > 0) {
            el.scrollTop += el.scrollHeight - prevHeightRef.current;
            prevHeightRef.current = 0;
        }
    }, [messages, hasMore]);

    useLayoutEffect(() => {
        if (!isSearchOpen && prevHeightRef.current === 0) {
            scrollToBottom();
        }
    }, [activeUser?.id, lastMessageId, isSearchOpen]);

    useEffect(() => {
        if (isSearchOpen && activeMatchId) {
            messageRefs.current[activeMatchId]?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    }, [isSearchOpen, activeMatchId]);

    useEffect(() => {
        setPage(1);
        prevHeightRef.current = 0;
        setIsSearchOpen(false);
        setSearchQuery("");
        setMatchIndex(0);
        setReply(null)
        setShowPicker(false);
        void stopRecording(false);
        setIsRecording(false);
        if (activeUser?.name) {
            sendGetPeopleMessages(activeUser.name, 1, activeUser.type);
        }
    }, [activeUser?.id]);

    useEffect(() => () => {
        void stopRecording(false);
    }, []);

    useEffect(() => {
        if (!showPicker) return;
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            if (
                pickerRef.current &&
                !pickerRef.current.contains(target) &&
                emojiBtnRef.current &&
                !emojiBtnRef.current.contains(target)
            ) {
                setShowPicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showPicker]);

    const dispatchAndSend = (rawText: string): boolean => {
        if(!rawText || !activeUser) return false;
        const isSent = sendChatMessage(activeUser.name, rawText, activeUser.type === 1 ? "room" : "people");
        const myUsername = localStorage.getItem("username") || "me";
        const newMessage: Message = {
            id: crypto.randomUUID(),
            senderId: myUsername,
            text: rawText,
            time: new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}),
            date: getVNDate(),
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
        let rawMess : string;
        if(reply){
            rawMess = encodeMessage({
                t:'reply',
                toId: reply.id,
                toUser: String(reply.senderId),
                quote: getPreviewText(reply.text),
                text,
                html: inputHtml,
            });
        } else if (showToolbar) {
            rawMess = encodeMessage({
                t:'rich',
                html:inputHtml,
                text,
            })
        } else {
            rawMess=text;
        }
        if (dispatchAndSend(rawMess)) {
            setInputText("");
            setInputHtml("");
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

    const handleVoiceClick = async () => {
        if (!activeUser || isUploading || isSendingVoice) return;
        if (!isRecording) {
            try {
                await startRecording();
                setIsRecording(true);
            } catch {
                window.alert('Không thể truy cập micro');
            }
            return;
        }
        setIsRecording(false);
        setIsSendingVoice(true);
        try {
            const file = await stopRecording(true);
            if (file) {
                const media = await uploadMedia(file);
                dispatchAndSend(encodeMessage({ t: media.type, url: media.url }));
            }
        } catch {
            window.alert('Gửi ghi âm thất bại');
        } finally {
            setIsSendingVoice(false);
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
        if(showToolbar){
            const editor = quillRef.current?.getEditor();
            if(!editor) return;
            const select = editor.getSelection(true);
            const index = select?select.index:editor.getLength()-1;
            editor.insertText(index, emoji.emoji, 'user');
            editor.setSelection(index+emoji.emoji.length,0);
            return;
        }
        const newText = inputText + emoji.emoji;
        setInputText(prev => prev + emoji.emoji);
        setInputHtml(textHtml(newText));
    };

    let voiceIcon = 'fa-solid fa-microphone';
    if (isSendingVoice) voiceIcon = 'fa-solid fa-spinner fa-spin';
    else if (isRecording) voiceIcon = 'fa-solid fa-stop';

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
                            <button type="button" className="info-toggle-btn" disabled={isInCall} onClick={() => initiateCall(activeUser.name)}>
                                <i className="fa-solid fa-phone"></i>
                            </button>
                        )}
                        {activeUser.type === 0 && (
                            <button type="button" className="info-toggle-btn" disabled={isInCall} onClick={() => initiateCall(activeUser.name, true)}>
                                <i className="fa-solid fa-video"></i>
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
                <div ref={messageListRef} className="message-list" onScroll={handleMessageScroll}>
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
                                    onCallback={!isInCall && activeUser.type === 0 ? (isVideo) => initiateCall(activeUser.name, Boolean(isVideo)) : undefined}
                                    onReply={setReply}
                                    onDelete={handleDelete}
                                    onPreview={setPreviewMedia}
                                />
                            </div>
                        );
                    })}
                    <div ref={messagesEndRef} />
                </div>
                {showPicker && (
                    <div ref={pickerRef} className={`emoji-picker ${reply ? 'with-reply' : ''}`}>
                        <EmojiPicker width={300} height="min(350px, calc(100vh - 140px))" onEmojiClick={sendEmoji} />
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
                <div className={`reply ${showToolbar?"format-open":""}`}>
                    <div ref={emojiBtnRef} className="emojis" onClick={() => setShowPicker((prev) => !prev)}>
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
                        disabled={isUploading || isSendingVoice}
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <i className={isUploading ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-photo-film'}></i>
                    </button>
                    <button
                        type="button"
                        className={`media-upload-btn ${isRecording ? 'recording' : ''}`}
                        title={isRecording ? 'Bấm để dừng và gửi' : 'Gửi tin nhắn thoại'}
                        disabled={isUploading || isSendingVoice}
                        onClick={handleVoiceClick}
                    >
                        <i className={voiceIcon}></i>
                    </button>
                    <button
                        type="button"
                        className={`format-toggle-btn ${showToolbar ? "active" : ""}`}
                        title="Định dạng tin nhắn"
                        aria-label="Bật hoặc tắt thanh định dạng"
                        aria-pressed={showToolbar}
                        onClick={() => setShowToolbar((oldValue) => !oldValue)}
                    >
                        <span className="format-letter">A</span>
                        <i className="fa-solid fa-pen format-pen"></i>
                    </button>
                    <div className="reply-main">
                        {showToolbar?(<div className="text-editor format-open">
                            <ReactQuill ref={quillRef}
                                        onKeyDown={(e)=>{if(e.key == "Enter" && !e.shiftKey){
                                            e.preventDefault();
                                            sendMessage();
                                        }}}
                                        onChangeSelection={(range) => {
                                            if (range) {
                                                savedRangeRef.current = range;
                                            }
                                        }}
                                theme="snow"
                                value={inputHtml}
                                onChange={(html, _delta, _source, editor) =>{
                                    setInputHtml(html);
                                    setInputText(editor.getText());
                                }}
                                placeholder={"Write something awesome..."}
                                modules={quillModules}
                                formats={formats}
                            />
                        </div>):(<label>
                            <input  ref={inputRef} className="form-control" type="text" placeholder="Type your message here" value={inputText} onChange={(e) => {
                                const text = e.target.value;
                                setInputText(text);
                                setInputHtml(textHtml(text));
                            }}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            sendMessage();
                                        }
                                    }} ></input>
                        </label>)}

                    </div>
                    <div className="reply-send" onClick={sendMessage}>
                        <i className="fa-regular fa-paper-plane"></i>
                    </div>
                </div>
            </div>
            <MediaBox media={previewMedia} onClose={() => setPreviewMedia(null)} />
        </>
    )
}
