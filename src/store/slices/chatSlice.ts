import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import avatar from '../../assets/woman_7185906.png';
import type {ChatState, Message, UserItem, RoomUserItem, ChatType} from '../../types/chat';

export function getConversationId(name: string, type: ChatType): string {
    return JSON.stringify([name, type]);
}
const initialState: ChatState = {
    users: [],
    activeConversationId: null,
    activeTarget: null,
    messagesByUser: {},
    hasMoreByUser: {},
    isInfoOpen: false,
};
function selectConversation(state: ChatState, id: string) {
    const user = state.users.find(item => item.id === id);
    if (!user) return;
    user.unreadCount = 0;
    state.activeConversationId = id;
    state.activeTarget = { ...user };
}
const chatSlice = createSlice({
    name: 'chat',
    initialState,
    reducers: {
        addRoom: (state, action: PayloadAction<string>) => {
            const name = action.payload;
            const id = getConversationId(name, 1);

            if (!state.users.some(user => user.id === id)) {
                state.users.unshift({
                    id,
                    name,
                    type: 1,
                    img: avatar,
                    isOnline: false,
                    unreadCount: 0,
                });
            }

            selectConversation(state, id);
        },
        setRoomInfo: (state, action: PayloadAction<{ name: string; owner?: string; members?: string[] }>) => {
            const id = getConversationId(action.payload.name, 1);
            const room = state.users.find(user => user.id === id);
            if (!room) return;
            if (action.payload.owner) room.owner = action.payload.owner;
            if (action.payload.members) room.members = action.payload.members;
            if (state.activeConversationId === id) {
                state.activeTarget = { ...room };
            }
        },
        removeRoom: (state, action: PayloadAction<string>) => {
            const roomName = action.payload.trim();
            const id = getConversationId(roomName, 1);
            state.users = state.users.filter(user => user.id !== id && !(user.name.trim() === roomName && user.type === 1));
            delete state.messagesByUser[id];
            delete state.hasMoreByUser[id];
            if (state.activeConversationId === id || (state.activeTarget?.name.trim() === roomName && state.activeTarget?.type === 1)) {
                const nextUser = state.users[0] ?? null;
                if (nextUser) {
                    nextUser.unreadCount = 0;
                }
                state.activeConversationId = nextUser?.id ?? null;
                state.activeTarget = nextUser ? { ...nextUser } : null;
                state.isInfoOpen = false;
            }
        },
        resetChat: state => {
            state.users = [];
            state.activeConversationId = null;
            state.activeTarget = null;
            state.messagesByUser = {};
            state.hasMoreByUser = {};
            state.isInfoOpen = false;
        },
        setActiveConversation: (state, action: PayloadAction<string>) => {
            selectConversation(state, action.payload) ;
        },
        setActiveTarget:(state, action: PayloadAction<UserItem>) => {
            selectConversation(state, action.payload.id) ;

        },
        setUserlist: (state, action: PayloadAction<RoomUserItem[]>) => {
            const prevUsers = [...state.users];
            const newUsers: UserItem[] = action.payload.map(item => {
                const id = getConversationId(item.name, item.type);
                const previous = prevUsers.find(user => user.id === id);
                return {
                    id,
                    name: item.name,
                    type: item.type,
                    img: previous?.img ?? avatar,
                    isOnline: item.isOnline ?? previous?.isOnline ?? false,
                    unreadCount: previous?.unreadCount ?? 0,
                    lastMessage: previous?.lastMessage,
                    time: item.actionTime || previous?.time,
                    owner: previous?.owner,
                    members: previous?.members,
                };
            });
            const serverUserKeys = new Set(newUsers.filter(u => u.type === 0).map(u => u.name.trim().toLowerCase()));
            const localOnlyUsers = prevUsers.filter(u => u.type === 0 && !serverUserKeys.has(u.name.trim().toLowerCase()));
            state.users = [...localOnlyUsers, ...newUsers];
            // for (const prev of prevUsers) {
            //     if (prev.type === 1 && !state.users.some(u => u.id === prev.id)) {
            //         state.users.unshift(prev);
            //     }
            // }
            const activeUser = state.users.find(
                user => user.id === state.activeConversationId
            ) ?? state.users[0];

            state.activeConversationId = activeUser?.id ?? null;
            state.activeTarget = activeUser ? { ...activeUser } : null;
        },
        setOnlineStatus: (state, action: PayloadAction<{ name: string; isOnline: boolean }>) => {
            const { name, isOnline } = action.payload;
            const id = getConversationId(name, 0);
            const user = state.users.find(item => item.id === id);
            if (!user) return;
            user.isOnline = isOnline;
            if (state.activeConversationId === id) {
                state.activeTarget = { ...user };
            }
        },
        addConnectUser: (state, action: PayloadAction<string>) => {
            const name = action.payload.trim();
            if(!name) return;
            const existing = state.users.find(user => user.type === 0 && user.name.trim().toLowerCase() === name.toLowerCase());
            const id = existing?.id ?? getConversationId(name, 0);
            if (!existing) {
                state.users.unshift({
                    id,
                    name,
                    type: 0,
                    img: avatar,
                    isOnline: false,
                    unreadCount: 0,
                });
            }
            selectConversation(state, id);
        },
        addMessage: (state, action: PayloadAction<{ conversationId: string; message: Message }>) => {
            const { conversationId, message } = action.payload;
            const text = message.text.trim();
            if (!text) return;
            const messages = state.messagesByUser[conversationId] ??= [];
            const isDuplicate = messages.some(m => m.id === message.id);
            if (!isDuplicate) {
                messages.push({ ...message, text });
            }
            let user = state.users.find(u => u.id === conversationId);
            if (!user){
                try {
                    const [name, type] = JSON.parse(conversationId);
                    user = {
                        id: conversationId,
                        name,
                        type,
                        img: avatar,
                        unreadCount: 0,
                    };
                    state.users.unshift(user);
                } catch {
                    return;
                }
            }
            user.lastMessage = text;
            user.time = new Date().toISOString();
            if (!message.isMe && state.activeConversationId !== conversationId) {
                user.unreadCount = (user.unreadCount || 0) + 1;
            }
            const userIndex = state.users.findIndex(u => u.id === conversationId);
            if (userIndex > 0) {
                const [targetUser] = state.users.splice(userIndex, 1);
                state.users.unshift(targetUser);
            }
        },
        setMessages: (state, action: PayloadAction<{ conversationId: string; messages: Message[]; hasMore?: boolean }>) => {
            const { conversationId, messages, hasMore = false } = action.payload;
            state.messagesByUser[conversationId] = messages;
            state.hasMoreByUser[conversationId] = hasMore;
            if (messages.length > 0) {
                const lastMsg = messages[messages.length - 1];
                const user = state.users.find(u => u.id === conversationId);
                if (user && !user.lastMessage) {
                    user.lastMessage = lastMsg.text;
                }
            }
        },
        prependMessages: (state, action: PayloadAction<{ conversationId: string; messages: Message[]; hasMore?: boolean }>) => {
            const { conversationId, messages, hasMore = false } = action.payload;
            const current = state.messagesByUser[conversationId] ?? [];
            const existingIds = new Set(current.map(m => m.id));
            state.messagesByUser[conversationId] = [...messages.filter(m => !existingIds.has(m.id)), ...current];
            state.hasMoreByUser[conversationId] = hasMore;
        },
        toggleInfo: (state) => { 
            state.isInfoOpen = !state.isInfoOpen; 
        },
        closeInfo: (state) => { 
            state.isInfoOpen = false; 
        },
        openInfo: (state) => {
            state.isInfoOpen = true;
        },
        deleMessage: (state, action: PayloadAction<{conversationID:string, messageID:string}>) => {
            const {conversationID, messageID} = action.payload;
            const messages = state.messagesByUser[conversationID] || [];
            const remainMess = messages.filter(m => m.id !== messageID);
            state.messagesByUser[conversationID] = remainMess;
            const user = state.users.find( (item)=> item.id == conversationID);
            if(user){
                const lastMess = remainMess[remainMess.length - 1];
                user.lastMessage = lastMess? lastMess.text : "";
            }
        }
    },
});

export const {addRoom, setRoomInfo, removeRoom, resetChat, setActiveConversation,setActiveTarget, setUserlist, setOnlineStatus,addConnectUser, addMessage, toggleInfo, closeInfo, openInfo,setMessages, prependMessages, deleMessage, } = chatSlice.actions;
export default chatSlice.reducer;