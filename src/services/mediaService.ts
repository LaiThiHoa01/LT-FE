const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'mdlujzds';
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'chat_socket';
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;

export interface UploadedMedia {
    type: 'img' | 'video';
    url: string;
}

export async function uploadMedia(file: File): Promise<UploadedMedia> {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
        throw new Error('Chỉ gửi hình ảnh hoặc video');
    }
    if (isImage && file.size > MAX_IMAGE_SIZE) {
        throw new Error('Ảnh vượt quá 5MB');
    }
    if (isVideo && file.size > MAX_VIDEO_SIZE) {
        throw new Error('Video vượt quá 25MB');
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

    return {
        type: isImage ? 'img' : 'video',
        url: data.secure_url,
    };
}
