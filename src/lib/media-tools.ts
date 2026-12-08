/**
 * ابزارهای رسانهٔ سمت مرورگر برای استودیو هوش مصنوعی.
 * همهٔ کارها روی دستگاه کاربر انجام می‌شود تا حجم ارسالی به مدل کم و
 * سرعت پاسخ‌دهی بیشتر شود؛ هیچ فایل خامی بدون فشرده‌سازی ارسال نمی‌شود.
 */

export type PreparedImage = {
  file: File;
  width: number;
  height: number;
  originalBytes: number;
  bytes: number;
};

export type ImageEditOptions = {
  brightness?: number;
  contrast?: number;
  saturation?: number;
  square?: boolean;
  maxEdge?: number;
  quality?: number;
};

const MAX_AI_EDGE = 1024;
const AI_JPEG_QUALITY = 0.78;

async function decode(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(blob);
    } catch {
      // fall through to <img> decoding
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("تصویر قابل خواندن نیست."));
      element.src = url;
    });
    return image;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

function sizeOf(image: ImageBitmap | HTMLImageElement) {
  return image instanceof HTMLImageElement
    ? { width: image.naturalWidth, height: image.naturalHeight }
    : { width: image.width, height: image.height };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("ساخت تصویر ناموفق بود."))),
      type,
      quality,
    );
  });
}

/** کاهش ابعاد و حجم تصویر تا حدی که مدل هنوز بتواند موضوع را تشخیص دهد. */
export async function prepareImageForAi(
  file: File,
  maxEdge = MAX_AI_EDGE,
): Promise<PreparedImage> {
  const image = await decode(file);
  const { width, height } = sizeOf(image);
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  if (scale >= 1 && file.size <= 420 * 1024) {
    return {
      file,
      width,
      height,
      originalBytes: file.size,
      bytes: file.size,
    };
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("پردازش تصویر در این مرورگر ممکن نیست.");
  context.drawImage(image as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  const blob = await canvasToBlob(canvas, "image/jpeg", AI_JPEG_QUALITY);
  if (image instanceof ImageBitmap) image.close();
  return {
    file: new File([blob], `${crypto.randomUUID()}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    }),
    width: canvas.width,
    height: canvas.height,
    originalBytes: file.size,
    bytes: blob.size,
  };
}

/** ویرایش واقعی تصویر: روشنایی، کنتراست، اشباع و برش مربعی. */
export async function renderEditedImage(
  file: File,
  options: ImageEditOptions = {},
): Promise<{ blob: Blob; width: number; height: number }> {
  const {
    brightness = 100,
    contrast = 100,
    saturation = 100,
    square = false,
    maxEdge = 1400,
    quality = 0.9,
  } = options;
  const image = await decode(file);
  const { width, height } = sizeOf(image);
  const sourceSize = square ? Math.min(width, height) : Math.max(width, height);
  const scale = Math.min(1, maxEdge / sourceSize);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((square ? sourceSize : width) * scale));
  canvas.height = Math.max(1, Math.round((square ? sourceSize : height) * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("پردازش تصویر در این مرورگر ممکن نیست.");
  context.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
  context.drawImage(
    image as CanvasImageSource,
    square ? (width - sourceSize) / 2 : 0,
    square ? (height - sourceSize) / 2 : 0,
    square ? sourceSize : width,
    square ? sourceSize : height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const blob = await canvasToBlob(canvas, "image/jpeg", quality);
  if (image instanceof ImageBitmap) image.close();
  return { blob, width: canvas.width, height: canvas.height };
}

/** گرفتن فریم واقعی از ویدیو به‌عنوان کاور/تامبنیل. */
export async function extractVideoFrame(
  file: File,
  timeSeconds: number,
  maxEdge = 1280,
): Promise<{ blob: Blob; dataUrl: string; duration: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("ویدیو قابل خواندن نیست."));
    });
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const target = Math.min(
      Math.max(0, timeSeconds),
      duration > 0 ? Math.max(0, duration - 0.1) : 0,
    );
    await new Promise<void>((resolve, reject) => {
      video.onseeked = () => resolve();
      video.onerror = () => reject(new Error("جابه‌جایی در ویدیو ممکن نشد."));
      video.currentTime = target;
    });
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("پردازش ویدیو در این مرورگر ممکن نیست.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await canvasToBlob(canvas, "image/jpeg", 0.85);
    return {
      blob,
      dataUrl: canvas.toDataURL("image/jpeg", 0.8),
      duration,
    };
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("خواندن فایل ناموفق بود."));
    reader.readAsDataURL(blob);
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} کیلوبایت`;
  return `${(bytes / 1024 / 1024).toFixed(1)} مگابایت`;
}
