"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export type UploadResult = { url: string; error?: string };

export async function uploadBlobDirect(
  blob: Blob,
  bucket: string,
  path: string,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  try {
    const supabase = createSupabaseBrowserClient();
    const session = await supabase.auth.getSession();
    const token = session.data.session?.access_token ?? supabaseAnonKey;
    const url = `${supabaseUrl}/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
    const uploadedUrl = await new Promise<string>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.setRequestHeader("apikey", supabaseAnonKey);
      xhr.setRequestHeader("Content-Type", contentType);
      xhr.setRequestHeader("x-upsert", "false");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl);
        } else {
          let message = "آپلود ناموفق بود.";
          try {
            const response = JSON.parse(xhr.responseText) as { code?: string; error?: string };
            if (response.code === "InvalidMimeType") {
              message = "فرمت فایل برای فضای ذخیره‌سازی پشتیبانی نمی‌شود.";
            } else if (xhr.status === 413) {
              message = "حجم ویدیو از سقف مجاز ۵۰ مگابایت بیشتر است.";
            } else if (response.error) {
              message = response.error;
            }
          } catch {
            // Keep the generic upload message for non-JSON responses.
          }
          reject(new Error(message));
        }
      };
      xhr.onerror = () => reject(new Error("خطای ارتباط با سرور."));
      xhr.send(blob);
    });
    return { url: uploadedUrl };
  } catch (error) {
    return { url: "", error: error instanceof Error ? error.message : "خطای آپلود." };
  }
}

async function compressToWebp(file: File): Promise<File> {
  if (!ALLOWED_TYPES[file.type]) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const maxDimension = 1600;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (!blob) return file;
    return new File([blob], `${crypto.randomUUID()}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}

/**
 * آپلود مستقیم فایل از مرورگر به Supabase Storage
 * این تابع فایل را از طریق Worker عبور نمی‌دهد — مستقیم به Supabase می‌رود
 */
export async function uploadImageDirect(
  file: File,
  bucket: string = "products",
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  try {
    const extension = ALLOWED_TYPES[file.type];
    if (!extension) {
      return { url: "", error: "فرمت تصویر پشتیبانی نمی‌شود (JPEG، PNG، WebP، AVIF)" };
    }

    if (file.size > 5 * 1024 * 1024) {
      return { url: "", error: "حجم هر تصویر نباید بیش از ۵ مگابایت باشد" };
    }

    const uploadFile = await compressToWebp(file);
    const uploadExtension = uploadFile.type === "image/webp" ? "webp" : extension;
    const path = `${crypto.randomUUID()}.${uploadExtension}`;
    return uploadBlobDirect(uploadFile, bucket, path, uploadFile.type, onProgress);
  } catch {
    return { url: "", error: "خطای ارتباط با سرور" };
  }
}

/**
 * آپلود چندین تصویر به‌صورت همزمان
 */
export async function uploadMultipleImages(
  files: File[],
  bucket: string = "products",
  onProgress?: (completed: number, total: number) => void,
): Promise<{ urls: string[]; errors: string[] }> {
  const urls: string[] = [];
  const errors: string[] = [];

  for (let i = 0; i < files.length; i++) {
    const result = await uploadImageDirect(files[i], bucket);
    if (result.error) {
      errors.push(result.error);
    } else if (result.url) {
      urls.push(result.url);
    }
    onProgress?.(i + 1, files.length);
  }

  return { urls, errors };
}
