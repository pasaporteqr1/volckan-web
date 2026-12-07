import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import { storage } from '../firebase';

export interface ImageUploadResult {
  url: string;
  isBase64: boolean;
  originalKB: number;
  compressedKB: number;
  savedPercent: number;
}

/**
 * Comprime una imagen a WebP manteniendo nitidez y orientación EXIF
 * usando browser-image-compression (con Web Worker y fallback a Canvas).
 */
export async function compressImageWebP(
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.84,
  maxSizeMB = 0.35
): Promise<Blob> {
  try {
    const compressed = await imageCompression(file, {
      maxSizeMB,
      maxWidthOrHeight: Math.max(maxWidth, maxHeight),
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: quality,
      alwaysKeepResolution: false
    });
    if (compressed && compressed.size > 0) {
      return compressed;
    }
  } catch (err) {
    console.warn('[ImageUpload] Fallback a compresión Canvas:', err);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas failure'));

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Blob failure'));
          },
          'image/webp',
          quality
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

export async function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function uploadImageWithFallback(
  file: File,
  folder = 'mercado-assets',
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.84
): Promise<ImageUploadResult> {
  const originalKB = Math.max(1, Math.round(file.size / 1024));
  const compressedBlob = await compressImageWebP(file, maxWidth, maxHeight, quality, 0.35);
  const compressedKB = Math.max(1, Math.round(compressedBlob.size / 1024));
  const savedPercent = Math.max(0, Math.round((1 - compressedBlob.size / Math.max(1, file.size)) * 100));

  if (storage) {
    try {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_') + '.webp';
      const fileRef = ref(storage, `${folder}/${Date.now()}_${cleanName}`);
      await uploadBytes(fileRef, compressedBlob, {
        contentType: 'image/webp',
        cacheControl: 'public, max-age=31536000'
      });
      const downloadUrl = await getDownloadURL(fileRef);
      return { url: downloadUrl, isBase64: false, originalKB, compressedKB, savedPercent };
    } catch (storageErr) {
      console.warn('[ImageUpload] Error en Firebase Storage, utilizando fallback Base64 WebP:', storageErr);
    }
  }

  // Fallback seguro a Base64 WebP compacto (mantiene peso apto para Firestore)
  const compactBlob = await compressImageWebP(file, 640, 800, 0.72, 0.12);
  const compactKB = Math.max(1, Math.round(compactBlob.size / 1024));
  const compactSaved = Math.max(0, Math.round((1 - compactBlob.size / Math.max(1, file.size)) * 100));
  const dataUrl = await blobToDataURL(compactBlob);
  return { url: dataUrl, isBase64: true, originalKB, compressedKB: compactKB, savedPercent: compactSaved };
}

export async function uploadImageToStorage(file: File, folder = 'mercado-assets'): Promise<string> {
  const res = await uploadImageWithFallback(file, folder);
  return res.url;
}

export async function uploadCarnetPhoto(
  file: File,
  submissionId: string
): Promise<{ url: string; storagePath?: string; isBase64: boolean }> {
  // Comprimir imagen a resolución ideal para carnets CR80 (600x780 px a 84% calidad WebP)
  const compressedBlob = await compressImageWebP(file, 600, 780, 0.84, 0.22);

  if (storage) {
    try {
      const storagePath = `carnet_photos/photo_${submissionId}.webp`;
      const fileRef = ref(storage, storagePath);
      await uploadBytes(fileRef, compressedBlob, {
        contentType: 'image/webp',
        cacheControl: 'public, max-age=31536000'
      });
      const downloadUrl = await getDownloadURL(fileRef);
      return { url: downloadUrl, storagePath, isBase64: false };
    } catch (storageErr) {
      console.warn('[ImageUpload] Error en Storage para foto de carnet, aplicando fallback Base64 WebP:', storageErr);
    }
  }

  // Fallback seguro a Base64 WebP de alta compresión
  const compactBlob = await compressImageWebP(file, 450, 560, 0.72, 0.12);
  const dataUrl = await blobToDataURL(compactBlob);
  return { url: dataUrl, isBase64: true };
}

export async function shrinkBase64Image(
  base64Str: string,
  maxWidth = 500,
  maxHeight = 650,
  quality = 0.72
): Promise<string> {
  if (!base64Str || !base64Str.startsWith('data:')) return base64Str;

  const effectiveMaxHeight = (typeof maxHeight === 'number' && maxHeight > 10) ? maxHeight : 650;
  const effectiveQuality = (typeof quality === 'number' && quality > 0 && quality <= 1) ? quality : 0.72;

  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > maxWidth || height > effectiveMaxHeight) {
        if (width / height > maxWidth / effectiveMaxHeight) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * effectiveMaxHeight) / height);
          height = effectiveMaxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(base64Str);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/webp', effectiveQuality);
      resolve(compressed);
    };
    img.onerror = () => resolve(base64Str);
  });
}
