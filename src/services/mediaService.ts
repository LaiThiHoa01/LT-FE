const CLOUD_NAME = 'mdlujzds';
const UPLOAD_PRESET = 'chat_socket';
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;

export interface UploadedMedia {
    type: 'img' | 'video' | 'audio';
    url: string;
}

export async function uploadMedia(file: File): Promise<UploadedMedia> {
    let type: UploadedMedia['type'];
    if (file.type.startsWith('image/')) {
        if (file.size > MAX_IMAGE_SIZE) throw new Error('Ảnh vượt quá 5MB');
        type = 'img';
    } else if (file.type.startsWith('video/')) {
        if (file.size > MAX_VIDEO_SIZE) throw new Error('Video vượt quá 25MB');
        type = 'video';
    } else if (file.type.startsWith('audio/')) {
        if (file.size > MAX_VIDEO_SIZE) throw new Error('Âm thanh vượt quá 25MB');
        type = 'audio';
    } else {
        throw new Error('Chỉ gửi hình ảnh, video hoặc âm thanh');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', UPLOAD_PRESET);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`, {
        method: 'POST',
        body: formData,
    });
    const data = await response.json();
    if (!response.ok || !data?.secure_url) {
        throw new Error(data?.error?.message || 'Tải tệp thất bại');
    }

    return { type, url: data.secure_url };
}

let recorder: MediaRecorder | null = null;
let audioChunks: Blob[] = [];

export async function startRecording(): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data);
    };
    recorder.start();
}

export function stopRecording(save = true): Promise<File | null> {
    return new Promise((resolve) => {
        if (!recorder) {
            resolve(null);
            return;
        }
        const current = recorder;
        recorder = null;
        current.onstop = () => {
            current.stream.getTracks().forEach((track) => track.stop());
            if (!save) {
                audioChunks = [];
                resolve(null);
                return;
            }
            const file = new File(audioChunks, `voice-${Date.now()}.webm`, { type: 'audio/webm' });
            audioChunks = [];
            resolve(file);
        };
        current.stop();
    });
}
