import type {ChatPayload} from "../../utils/messageFormat.ts";
import {useEffect} from "react";

export type MediaItem = Extract<ChatPayload, { t: 'img' | 'video'}>;
interface MediaItemProps {
    media: MediaItem | null;
    onClose: () => void;
}
export default function MediaBox({ media, onClose }: MediaItemProps) {
    useEffect(()=>{
        if(!media) return;
        const onKeydown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeydown);
        return () => window.removeEventListener('keydown', onKeydown);
        }, [media, onClose]
    );
    if(!media) return null;
    const downloadUrl = media.url.includes('/upload/')
        ? media.url.replace('/upload/', '/upload/fl_attachment/')
        : media.url;
    return (
        <div className="media-lightbox-overlay" onClick={onClose}>
            <div className="media-lightbox-content" onClick={(e) => e.stopPropagation()}>
                <div className="media-lightbox-actions">
                    <a href={downloadUrl} download className="media-lightbox-btn" title="Tải xuống">
                        <i className="fa-solid fa-download"></i>
                    </a>
                    <a href={media.url} target="_blank" rel="noreferrer" className="media-lightbox-btn" title="Mở tệp gốc">
                        <i className="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                    <button type="button" className="media-lightbox-btn" onClick={onClose} title="Đóng">
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>
                {media.t === 'img' ? (
                    <img src={media.url} alt="Xem trước" className="media-lightbox-img" />
                ) : (
                    <video src={media.url} controls autoPlay className="media-lightbox-video" />
                )}
            </div>
        </div>
    );
}