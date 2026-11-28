import {
  ImageKitAbortError,
  ImageKitInvalidRequestError,
  ImageKitServerError,
  ImageKitUploadNetworkError,
  upload,
} from '@imagekit/javascript';
import { auth } from './firebase';
import { getOrCreateVisitorKey } from './visitor';

export const IMAGEKIT_PUBLIC_KEY = 'public_uJXTbESL3WPdoCxVHQTlCLP1hf8=';
export const IMAGEKIT_URL_ENDPOINT = 'https://ik.imagekit.io/gssee4822';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15MB raw before compression
const UPLOAD_TIMEOUT_MS = 20_000; // Strict 20-second timeout

export interface ImageKitAuthResponse {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  urlEndpoint: string;
}

export interface UploadImageOptions {
  file: File;
  folder?: string;
  authMode?: 'admin' | 'visitor';
  onProgress?: (percent: number) => void;
}

export interface UploadedImageResult {
  url: string;
  fileId: string;
  name: string;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Unsupported format. Please select a JPG, JPEG, PNG, or WEBP image.';
  }
  if (file.size <= 0) {
    return 'Selected image file appears empty.';
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    return 'Image exceeds 15 MB maximum file size.';
  }
  return null;
}

export async function compressImageFile(
  file: File,
  maxDimension = 1400,
  quality = 0.84
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      const outputMime =
        file.type === 'image/png' ? 'image/webp' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
      const ext = outputMime === 'image/webp' ? 'webp' : 'jpg';
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(new File([blob], `${baseName || 'upload'}.${ext}`, { type: outputMime }));
        },
        outputMime,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not process selected image.'));
    };

    img.src = objectUrl;
  });
}

async function fetchImageKitSignature(authMode: 'admin' | 'visitor'): Promise<ImageKitAuthResponse> {
  let response: Response;

  if (authMode === 'visitor') {
    const visitorKey = getOrCreateVisitorKey();
    response = await fetch('/api/imagekit/visitor-auth', {
      method: 'GET',
      headers: {
        'x-visitor-key': visitorKey,
      },
    });
  } else {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Administrator sign-in is required to upload gallery images.');
    }
    const idToken = await user.getIdToken();
    response = await fetch('/api/imagekit/auth', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
    if (body.code === 'IMAGEKIT_NOT_CONFIGURED') {
      throw new Error(
        body.error ||
          'ImageKit private key is not configured on the server. Add IMAGEKIT_PRIVATE_KEY to Secrets.'
      );
    }
    throw new Error(body.error || 'Upload failed, try again.');
  }

  return (await response.json()) as ImageKitAuthResponse;
}

export async function uploadImageToImageKit({
  file,
  folder = '/world-hookup-fun-chat',
  authMode = 'admin',
  onProgress,
}: UploadImageOptions): Promise<UploadedImageResult> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  onProgress?.(5);
  const compressed = await compressImageFile(file);
  onProgress?.(18);

  const authParams = await fetchImageKitSignature(authMode);
  onProgress?.(25);

  const targetFolder =
    authMode === 'visitor' ? `/visitor-chat/${getOrCreateVisitorKey()}` : folder;

  const abortController = new AbortController();
  const timeoutId = window.setTimeout(() => {
    abortController.abort(new Error('Upload timed out after 20 seconds.'));
  }, UPLOAD_TIMEOUT_MS);

  try {
    const result = await upload({
      file: compressed,
      fileName: compressed.name,
      token: authParams.token,
      expire: authParams.expire,
      signature: authParams.signature,
      publicKey: authParams.publicKey || IMAGEKIT_PUBLIC_KEY,
      folder: targetFolder,
      useUniqueFileName: true,
      abortSignal: abortController.signal,
      onProgress: (event: ProgressEvent) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = 25 + Math.round((event.loaded / event.total) * 75);
          onProgress?.(Math.min(99, pct));
        }
      },
    });

    if (!result.url) {
      throw new Error('Upload failed, try again.');
    }

    onProgress?.(100);
    return {
      url: result.url,
      fileId: result.fileId || '',
      name: result.name || compressed.name,
    };
  } catch (error) {
    if (error instanceof ImageKitAbortError) {
      throw new Error('Upload timed out after 20 seconds. Please check your connection and try again.');
    }
    if (
      error instanceof ImageKitInvalidRequestError ||
      error instanceof ImageKitUploadNetworkError ||
      error instanceof ImageKitServerError
    ) {
      throw new Error('Upload failed, try again.');
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Upload failed, try again.');
  } finally {
    window.clearTimeout(timeoutId);
  }
}
