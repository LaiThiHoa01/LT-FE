import User from "./User.tsx";
import type { UserItem } from "../../types/chat.ts";
import {setActiveTarget} from "../../store/slices/chatSlice.ts";
import {useAppSelector, useAppDispatch} from "../../store/store.ts";
import "./ListUser.css"
import {useState} from "react";
import {sendCheckUserOnline, sendGetPeopleMessages} from "../../services/chatService.ts";

export default function ListUser({ search = '' }: { search?: string }) {
    const dispatch = useAppDispatch();
    const users = useAppSelector((state) => state.chat.users);
    const activeTarget = useAppSelector((state) => state.chat.activeTarget);
    const [filter, setFilter] = useState<'all' | 'user' | 'room' | 'online'>('all');

    const handleSelect = (user: UserItem) => {
        dispatch(setActiveTarget(user));
        if (user.type === 0) {
            sendCheckUserOnline(user.name);
        }
        sendGetPeopleMessages(user.name.trim(), 1, user.type);
    };
    const onlineCount = users.filter((user) => user.type === 0 && user.isOnline).length;
    const filteredUsers = users.filter((user) => {
        const matchType = filter === 'all' || (filter === 'user' ? user.type === 0 : filter === 'room' ? user.type === 1 : user.type === 0 && Boolean(user.isOnline));
        const matchSearch = user.name.toLowerCase().includes(search.toLowerCase().trim());
        return matchType && matchSearch;
    });
    return (
        <div className="list-user-container">
            <div className="filter-header">
                <span>Danh sách</span>
                <select className="filter-select" value={filter}
                    onChange={(e) => {
                        const next = e.target.value as 'all' | 'user' | 'room' | 'online';
                        setFilter(next);
                        if (next === 'online') users.forEach((u) => u.type === 0 && sendCheckUserOnline(u.name));
                    }}
                >
                    <option value="all">Tất cả</option>
                    <option value="user">Người</option>
                    <option value="room">Nhóm</option>
                    <option value="online">Hoạt động ({onlineCount})</option>
                </select>
            </div>
            <div className="user-list">
                {filteredUsers.length === 0 ? (
                    <div className="user-list-empty">
                        {filter === 'online' ? 'Không có ai đang hoạt động' : 'Không tìm thấy kết quả'}
                    </div>
                ) : (
                    filteredUsers.map((user) => {
                    const isSelected = activeTarget?.id === user.id;
                    return (
                        <div key={user.id} onClick={() => handleSelect(user)}>
                            <User user={user} isSelected={isSelected}/>
                        </div>
                    );
                }))}
            </div>
        </div>
    );
}