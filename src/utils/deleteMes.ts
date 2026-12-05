import type {Message} from "../types/chat.ts";

function getKey(username:string,conversationId:string){
    return `deleteMess:${username}:${conversationId}`;
}
export function getIDMess(username:string, conversationId:string):string[]{
    const save= localStorage.getItem(getKey(username,conversationId));
    if(!save) return [];
    try{
        const id = JSON.parse(save);
        return Array.isArray(id) ? id.map(String) : [];
    } catch {
        return [];
    }
};
export function saveIDDelete(username:string, conversationId:string, messId:string){
    const id = getIDMess(username, conversationId);
    if(!id.includes(String(messId))) {
        id.push(String(messId));
        localStorage.setItem(getKey(username, conversationId), JSON.stringify(id));
    }
}
export function hideMessDelete(mess:Message[], username:string, conversationId:string){
    const deleteId = getIDMess(username, conversationId);
    return mess.filter((m)=>!deleteId.includes(String(m.id)));
}