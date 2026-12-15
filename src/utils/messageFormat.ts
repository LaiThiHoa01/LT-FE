const PREFIX = '__chat__:';

export type ChatPayload =
    | { t: 'img'; url: string }
    | { t: 'video'; url: string }
    | { t: 'audio'; url: string }
    | { t: 'rich'; html: string; text: string }
    | { t: 'reply'; toId: string; toUser: string; quote: string; text: string; html?: string }
    | { t: 'recall'; targetId: string }
    | { t: 'call'; status: 'connected' | 'missed'; duration?: string; isVideo?: boolean };

export function encodeMessage(payload: ChatPayload): string {
    return `${PREFIX}${JSON.stringify(payload)}`;
}

export function parseMessage(raw?: string): ChatPayload | null {
    if (!raw || !raw.startsWith(PREFIX)) return null;
    try {
        const parsed = JSON.parse(raw.slice(PREFIX.length));
        if (parsed && typeof parsed === 'object' && typeof parsed.t === 'string') {
            return parsed as ChatPayload;
        }
        return null;
    } catch {
        return null;
    }
}

function stripHtml(text: string): string {
    return text.replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\s+/g, ' ').trim();
}

export function getPreviewText(raw?: string): string {
    if (!raw) return '';
    const payload = parseMessage(raw);
    if (!payload) return stripHtml(raw);
    switch (payload.t) {
        case 'img':
            return '[Hình ảnh]';
        case 'video':
            return '[Video]';
        case 'audio':
            return '[Tin nhắn thoại]';
        case 'rich':
            return payload.text;
        case 'reply':
            return stripHtml(payload.text);
        case 'recall':
            return 'Tin nhắn đã được thu hồi';
        case 'call':
            return payload.status === 'missed'
                ? (payload.isVideo ? '[Cuộc gọi video nhỡ]' : '[Cuộc gọi nhỡ]')
                : (payload.isVideo ? '[Cuộc gọi video]' : '[Cuộc gọi thoại]');
        default:
            return '';
    }
}

export function getSearchableText(raw?: string): string {
    if (!raw) return '';
    const payload = parseMessage(raw);
    if (!payload) return stripHtml(raw);
    if (payload.t === 'rich') return stripHtml(payload.text);
    if (payload.t === 'reply') return stripHtml(payload.text);
    if (payload.t === 'call') return payload.status === 'missed' ? (payload.isVideo ? 'Cuộc gọi video nhỡ' : 'Cuộc gọi nhỡ') : (payload.isVideo ? 'Cuộc gọi video' : 'Cuộc gọi thoại');
    return '';
}
