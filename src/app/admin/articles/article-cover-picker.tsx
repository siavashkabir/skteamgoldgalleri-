"use client";

import Image from "next/image";
import { useState } from "react";
import { uploadImageDirect } from "@/lib/upload-client";

export default function ArticleCoverPicker({
  gallery,
  initialUrl = "",
}: {
  gallery: string[];
  initialUrl?: string;
}) {
  const [coverUrl, setCoverUrl] = useState(initialUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [uploadPercent, setUploadPercent] = useState(0);

  async function uploadCover(file: File | undefined) {
    if (!file) return;
    setError("");
    setUploading(true);
    const result = await uploadImageDirect(file, "products", setUploadPercent);
    setUploading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.url) setCoverUrl(result.url);
  }

  return (
    <div className="space-y-3 sm:col-span-2">
      <input name="cover_image" type="hidden" value={coverUrl} />
      {coverUrl ? (
        <div className="relative w-full max-w-sm">
          <Image
            alt="کاور انتخاب‌شده مقاله"
            className="h-44 w-full rounded-2xl object-cover"
            height={352}
            src={coverUrl}
            unoptimized
            width={704}
          />
          <button
            className="absolute left-2 top-2 rounded-lg bg-black/70 px-2 py-1 text-xs text-white"
            onClick={() => setCoverUrl("")}
            type="button"
          >
            حذف کاور
          </button>
        </div>
      ) : null}

      {gallery.length ? (
        <div>
          <p className="mb-2 text-sm text-[#c5c1b6]">انتخاب از گالری فروشگاه</p>
          <div className="flex max-h-52 flex-wrap gap-2 overflow-y-auto">
            {gallery.map((url) => (
              <button
                className={`overflow-hidden rounded-xl border p-1 ${
                  coverUrl === url
                    ? "border-[#d6ad56]"
                    : "border-white/[0.09]"
                }`}
                key={url}
                onClick={() => setCoverUrl(url)}
                type="button"
              >
                <Image
                  alt=""
                  className="h-20 w-20 object-cover"
                  height={80}
                  src={url}
                  unoptimized
                  width={80}
                />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <label className="block text-sm text-[#c5c1b6]">
        یا آپلود تصویر جدید
        <input
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="mt-2 block w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 py-2 text-sm"
          disabled={uploading}
          onChange={(event) => void uploadCover(event.target.files?.[0])}
          type="file"
        />
      </label>
      {uploading ? <p className="text-xs text-[#d6ad56]">در حال آپلود کاور...</p> : null}
      {uploading ? <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-[#d6ad56]" style={{width:`${uploadPercent}%`}} /></div> : null}
      {error ? <p className="text-xs text-red-300">{error}</p> : null}
    </div>
  );
}
