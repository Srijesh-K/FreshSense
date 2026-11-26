export interface ProcessedImagePayload {
  base64: string;
  mimeType: string;
  previewDataUrl: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

function renderScaledDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
): { dataUrl: string; width: number; height: number } {
  const ratio = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * ratio));
  const height = Math.max(1, Math.round(img.naturalHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }
  ctx.drawImage(img, 0, 0, width, height);
  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    width,
    height,
  };
}

export async function processImageFile(file: File): Promise<ProcessedImagePayload> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const main = renderScaledDataUrl(img, 1280, 0.88);
    const thumb = renderScaledDataUrl(img, 240, 0.72);
    const base64 = main.dataUrl.split(',')[1] || '';

    return {
      base64,
      mimeType: 'image/jpeg',
      previewDataUrl: main.dataUrl,
      thumbnailDataUrl: thumb.dataUrl,
      width: main.width,
      height: main.height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function processImageUrl(imageUrl: string): Promise<ProcessedImagePayload> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error('Failed to load sample image.');
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objectUrl);
    const main = renderScaledDataUrl(img, 1280, 0.88);
    const thumb = renderScaledDataUrl(img, 240, 0.72);
    const base64 = main.dataUrl.split(',')[1] || '';

    return {
      base64,
      mimeType: 'image/jpeg',
      previewDataUrl: main.dataUrl,
      thumbnailDataUrl: thumb.dataUrl,
      width: main.width,
      height: main.height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function processVideoFrame(video: HTMLVideoElement): ProcessedImagePayload {
  const width = video.videoWidth || 1280;
  const height = video.videoHeight || 720;
  const scale = Math.min(1, 1280 / Math.max(width, height));
  const outW = Math.round(width * scale);
  const outH = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not capture camera frame.');
  }
  ctx.drawImage(video, 0, 0, outW, outH);
  const previewDataUrl = canvas.toDataURL('image/jpeg', 0.9);

  const thumbScale = Math.min(1, 240 / Math.max(width, height));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(width * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(height * thumbScale));
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);
  const base64 = previewDataUrl.split(',')[1] || '';

  return {
    base64,
    mimeType: 'image/jpeg',
    previewDataUrl,
    thumbnailDataUrl,
    width: outW,
    height: outH,
  };
}
