import { PDFDocument } from 'pdf-lib';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase';

export interface PdfUploadResult {
  url: string;
  name: string;
  originalKB: number;
  compressedKB: number;
  savedPercent: number;
}

/**
 * Optimiza y comprime un archivo PDF usando pdf-lib (Object Streams + limpieza de metadatos)
 * manteniendo intacta la calidad vectorial y de texto.
 */
export async function compressPdfFile(file: File): Promise<{ blob: Blob; originalKB: number; compressedKB: number; savedPercent: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const originalBytes = new Uint8Array(arrayBuffer);
  const originalKB = Math.max(1, Math.round(originalBytes.byteLength / 1024));

  try {
    const pdfDoc = await PDFDocument.load(originalBytes, {
      ignoreEncryption: true,
      updateMetadata: false
    });

    // Limpiar metadatos redundantes para reducir peso
    pdfDoc.setProducer('volckan.mercado');
    pdfDoc.setCreator('volckan.mercado');

    const optimizedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
      objectsPerTick: 50
    });

    // Solo usar el optimizado si realmente redujo o igualó el peso
    const bestBytes = optimizedBytes.byteLength < originalBytes.byteLength
      ? optimizedBytes
      : originalBytes;

    const blob = new Blob([new Uint8Array(bestBytes)], { type: 'application/pdf' });
    const compressedKB = Math.max(1, Math.round(bestBytes.byteLength / 1024));
    const savedPercent = Math.max(0, Math.round((1 - bestBytes.byteLength / Math.max(1, originalBytes.byteLength)) * 100));

    return { blob, originalKB, compressedKB, savedPercent };
  } catch (err) {
    console.warn('[PdfUpload] No se pudo recomprimir el PDF, usando original:', err);
    return {
      blob: new Blob([originalBytes], { type: 'application/pdf' }),
      originalKB,
      compressedKB: originalKB,
      savedPercent: 0
    };
  }
}

/**
 * Comprime y sube un PDF adjunto (ficha técnica, muestra de libro o catálogo) a Firebase Storage.
 */
export async function uploadPdfToStorage(file: File, folder = 'mercado-pdfs'): Promise<PdfUploadResult> {
  const { blob, originalKB, compressedKB, savedPercent } = await compressPdfFile(file);

  if (!storage) {
    throw new Error('Firebase Storage no está disponible para subir archivos PDF.');
  }

  const cleanName = file.name.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf';
  const fileRef = ref(storage, `${folder}/${Date.now()}_${cleanName}`);
  await uploadBytes(fileRef, blob, {
    contentType: 'application/pdf',
    cacheControl: 'public, max-age=31536000'
  });
  const url = await getDownloadURL(fileRef);

  return {
    url,
    name: file.name,
    originalKB,
    compressedKB,
    savedPercent
  };
}
