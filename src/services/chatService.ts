import {sendJsonMessage} from "./websocketService.ts"
import type {ChatType, Message, RoomUserItem} from "../types/chat.ts";
import {addMessage, addRoom, getConversationId, prependMessages, setMessages, setOnlineStatus, setRoomInfo, setUserlist} from "../store/slices/chatSlice.ts";
import {store} from "../store/store.ts";
import {isRoomLeft} from "./roomService.ts";
import {handleCallSignal, isCallSignal} from "./callService.ts";
import {hideMessDelete} from "../utils/deleteMes.ts";

const onlineCheckQueue: string[] = [];
let currentChatTarget: { name: string; type: ChatType; page?: number } | null = null;
export function encodeEmoji(text: string): string {
    if (!text) {
        return "";
    }
    return text.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function(emoji) {
        const codePoint = emoji.codePointAt(0);
        if (codePoint !== undefined) {
            const hexCode = codePoint.toString(16);
            return `[e:${hexCode}]`;
        }
        return emoji;
    });
}
export function decodeEmoji(text: string): string {
    if (!text) {
        return "";
    }
    return text.replace(/\[e:([0-9a-fA-F]+)\]/g, function(match, hexString) {
        const codeNumber = parseInt(hexString, 16);
        const isInvalid = isNaN(codeNumber) || codeNumber < 0 || codeNumber > 0x10FFFF;
        if (isInvalid) {
            return match;
        }
        return String.fromCodePoint(codeNumber);
    });
}
let checkUserExist: ((isExist: boolean, hasError?: boolean) => void) | null = null;

export function sendGetUserList(){
    sendJsonMessage({
        action: "onchat",
        data: {
            event: "GET_USER_LIST",
            data: {}
        }
    })
}
export function sendCheckUserOnline(username : string){
    const trimmed = username.trim();
    if (!trimmed || onlineCheckQueue.includes(trimmed)) return;
    if (sendJsonMessage({
        action: "onchat",
        data: {
            event: "CHECK_USER_ONLINE",
            data: {
                user: trimmed,
            }
        }
    }))
    onlineCheckQueue.push(trimmed);
}
export function sendCheckUserExist(username: string, callback?: (isExist: boolean, hasError?: boolean) => void) {
    if (!callback) return;
    const isSent = sendJsonMessage({
        action: "onchat",
        data: {
            event: "CHECK_USER_EXIST",
            data: {
                user: username.trim(),
            }
        }
    });
    if (!isSent) {
        callback(false, true);
        return;
    }
    const timer = setTimeout(() => {
        if (checkUserExist) {
            checkUserExist = null;
            callback(false, true);
        }
    }, 5000);
    checkUserExist = (isExist, hasError) => {
        clearTimeout(timer);
        callback(isExist, hasError);
    };
}
// gửi tn
export function sendChatMessage(to: string, mes: string, type: "people" | "room" = "people"): boolean {
    return sendJsonMessage({
        action: "onchat",
        data: {
            event: "SEND_CHAT",
            data: {
                type: type,
                to: to,
                mes: encodeEmoji(mes),
            }
        }
    });
}
let lastRequested: { name: string; type: ChatType; page: number; time: number } | null = null;
export function getVNDate(d = new Date()): string {
    return new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}
function isSameUser(a?: string | null, b?: string | null): boolean {
    return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());
}
function add7Hours(createAt?: string) {
    const d = createAt ? new Date(createAt.trim().replace(" ", "T").replace(/Z?$/, "Z")) : null;
    if (!d || isNaN(d.getTime())) return { date: "", time: "" };
    const vn = new Date(d.getTime() + 7 * 3600000).toISOString();
    return { date: vn.slice(0, 10), time: vn.slice(11, 16) };
}
//  lịch sử tn
export function sendGetPeopleMessages(name: string, page = 1, type: ChatType = 0): boolean {
    const trimmedName = name.trim();
    if (!trimmedName) return false;
    if (type === 1 && isRoomLeft(trimmedName)) return false;
    const now = Date.now();
    if (lastRequested && lastRequested.name === trimmedName && lastRequested.type === type && lastRequested.page === page && now - lastRequested.time < 400)
        return false;
    const isSent = sendJsonMessage({
        action: "onchat",
        data: type === 1
            ? (page > 1
                ? { event: "GET_ROOM_CHAT_MES",
                    data: {
                    name: trimmedName, page
                }
            }
                : { event: "JOIN_ROOM",
                    data: {
                    name: trimmedName
                }
            })
            : { event: "GET_PEOPLE_CHAT_MES",
                data: {
                name: trimmedName, page
            }
        }
    });
    if (isSent) {
        lastRequested = { name: trimmedName, type, page, time: now };
        currentChatTarget = { name: trimmedName, type, page };
    }
    return isSent;
}
export function handleChatUser(response: any ){
    if(!response) return;
    if(response.status === "error"){
        console.error(response.mes || response.error);
        if (response.event === "CHECK_USER_ONLINE") {
            const targetUser = onlineCheckQueue.shift();
            if (targetUser) {
                store.dispatch(setOnlineStatus({ name: targetUser, isOnline: false }));
            }
        }
        if (checkUserExist && (response.event === "CHECK_USER_EXIST" || !response.event)) {
            const callback = checkUserExist;
            checkUserExist = null;
            callback(false, true);
        }
        return;
    }
    if(response.status !== "success") return;

    switch(response.event){
        case "GET_USER_LIST": {
            const rawList: RoomUserItem[] = Array.isArray(response.data) ? response.data : [];
            const list = rawList.filter(item => !(item.type === 1 && isRoomLeft(item.name)));
            store.dispatch(setUserlist(list));
            for (const item of list) {
                if (item.type === 0 && item.name) {
                    sendCheckUserOnline(item.name);
                }
            }
            const currentActive = store.getState().chat.activeTarget;
            if (currentActive?.name) {
                sendGetPeopleMessages(currentActive.name, 1, currentActive.type);
            }
            break;
        }
        case "CHECK_USER_ONLINE": {
            const targetUser = onlineCheckQueue.shift();
            if (targetUser) {
                store.dispatch(setOnlineStatus({
                    name: targetUser,
                    isOnline: Boolean(response.data?.status),
                }));
            }
            break;
        }
         case "SEND_CHAT": {
            const data = response.data;
            if (!data) break;
            const myUsername = localStorage.getItem("username");
            const isMe = isSameUser(data.name, myUsername);
            const isRoom = data.type === "room" || data.type === 1 || data.type === "1";
            const partnerName = isRoom ? data.to : (isMe? data.to : data.name)
            if(!partnerName || (isRoom && isRoomLeft(partnerName))) break;
            const chatType: ChatType = isRoom ? 1 : 0;
            const conversationId = getConversationId(partnerName, chatType);
            if (isMe) break;
            if (!isRoom && isCallSignal(data.mes)) {
                void handleCallSignal(data.name, data.mes);
                break;
            }
            const newMsg: Message = {
                id: String(Date.now()),
                senderId: data.name,
                text: decodeEmoji(data.mes),
                time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                date: getVNDate(),
                isMe: false,
            };
            store.dispatch(addMessage({ conversationId, message: newMsg }));
            break;
        }
        case "JOIN_ROOM": {
            const raw = response.data;
            const roomName = (typeof raw === "string" ? raw : raw?.name) || currentChatTarget?.name;
            if (!raw || !roomName || isRoomLeft(roomName))
                break;
            const myUsername = localStorage.getItem("username");
            const chatData = raw.chatData || raw.chatMess;
            const chatList = Array.isArray(chatData) ? chatData : [];
            const fallbackTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const messages: Message[] = chatList
                .map((item: any, idx: number) => {
                    const { time, date } = add7Hours(item.createAt);
                    return {
                        id: item.id != null ? String(item.id) : `room-${Date.now()}-${idx}`,
                        senderId: item.name,
                        text: decodeEmoji(item.mes),
                        time: time || item.createAt || fallbackTime,
                        date,
                        isMe: isSameUser(item.name, myUsername),
                    };
                })
                .sort((a, b) => Number(a.id) - Number(b.id));
            const conversationId = getConversationId(roomName, 1);
            const visibleMess = hideMessDelete(
                messages,
                myUsername || "",
                conversationId
            );
            store.dispatch(addRoom(roomName));
            const owner = typeof raw.own === "string" ? raw.own : typeof raw.owner === "string" ? raw.owner : undefined;
            const ownerKey = owner?.trim().toLowerCase();
            const rawMembers = raw.userList || raw.user;
            const members = Array.isArray(rawMembers)
                ? Array.from(new Set(
                    rawMembers
                        .map((u: any) => (typeof u === "string" ? u : u?.name))
                        .filter((name: unknown): name is string => Boolean(name && typeof name === "string"))
                        .filter((name) => !ownerKey || name.trim().toLowerCase() !== ownerKey)
                ))
                : undefined;
            if (owner || members) {
                store.dispatch(setRoomInfo({ name: roomName, owner, members }));
            }
            store.dispatch(setMessages({ conversationId, messages: visibleMess, hasMore: chatList.length >= 50 }));
            break;
        }
        case "GET_ROOM_CHAT_MES":
        case "GET_PEOPLE_CHAT_MES": {
            const isRoom = response.event === "GET_ROOM_CHAT_MES";
            const myUsername = localStorage.getItem("username");
            const raw = response.data;
            const rawList: any[] = Array.isArray(raw) ? raw : (raw?.chatData || raw?.chatMess || []);
            let partnerName = (!Array.isArray(raw) && raw?.name) || currentChatTarget?.name;
            if (!partnerName && rawList.length > 0) {
                partnerName = isRoom ? rawList[0].to : (isSameUser(rawList[0].name, myUsername) ? rawList[0].to : rawList[0].name);
            }
            if (!partnerName || (isRoom && isRoomLeft(partnerName))) break;
            const conversationId = getConversationId(partnerName, isRoom ? 1 : 0);
            const messages: Message[] = rawList.filter(item => isRoom || !isCallSignal(item?.mes)).map((item, idx) => {
                const { time, date } = add7Hours(item.createAt);
                return {
                    id: item.id != null ? String(item.id) : `${Date.now()}-${idx}`,
                    senderId: item.name,
                    text: decodeEmoji(item.mes),
                    time: time || item.createAt || "",
                    date,
                    isMe: item.name === myUsername,
                };
            });
            // sắp xếp tn
            messages.sort((a, b) => Number(a.id) - Number(b.id));
            const visibleMess = hideMessDelete(
                messages,
                myUsername || "",
                conversationId
            );
            const saveAction = (currentChatTarget?.page ?? 1) > 1 ? prependMessages : setMessages;
            store.dispatch(saveAction({ conversationId, messages: visibleMess, hasMore: rawList.length >= 50 }));
            break;
        }
        case "CHECK_USER_EXIST": {
            if (checkUserExist) {
                const callback = checkUserExist;
                checkUserExist = null;
                callback(response.data?.status === true);
            }
            break;
        }
        default:
            break;
    }
}