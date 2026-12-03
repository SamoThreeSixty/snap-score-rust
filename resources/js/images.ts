const MAX_DIMENSION = 1600;
const QUALITY = 0.82;

/**
 * Shrinks a photo before upload: phone cameras produce 3–5 MB files, which often fail on the weak
 * signal in arcades. Scales the longest side down to 1600px, which keeps score digits readable, and
 * re-encodes as WebP, or JPEG where the browser can't encode WebP (older Safari).
 *
 * Returns the original file if it can't be decoded (HEIC in most browsers, say) or if the result
 * isn't smaller, so the server's validation still has the final word.
 */
export async function compressImage(file: File): Promise<File> {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') {
        return file;
    }

    try {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);

        const context = canvas.getContext('2d');
        if (!context) {
            return file;
        }

        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();

        // toBlob silently falls back to PNG for types it can't encode, so check what came back.
        let blob = await toBlob(canvas, 'image/webp');
        if (blob?.type !== 'image/webp') {
            blob = await toBlob(canvas, 'image/jpeg');
        }

        if (!blob || blob.size >= file.size) {
            return file;
        }

        const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
        const name = `${file.name.replace(/\.[^.]*$/, '') || 'proof'}.${extension}`;

        return new File([blob], name, { type: blob.type, lastModified: file.lastModified });
    } catch {
        return file;
    }
}

function toBlob(canvas: HTMLCanvasElement, type: string) {
    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

export function formatBytes(bytes: number) {
    return bytes < 1024 * 1024
        ? `${Math.max(1, Math.round(bytes / 1024))} KB`
        : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
