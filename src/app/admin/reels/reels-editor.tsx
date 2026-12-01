"use client";

import { useRef, useState } from "react";
import { uploadBlobDirect } from "@/lib/upload-client";

type SubtitleCue = { start: number; end: number; text: string };
type BrowserFFmpeg = {
  loaded: boolean;
  load: (options: { coreURL: string; wasmURL: string }) => Promise<void>;
  on: (event: "progress", callback: (payload: { progress: number }) => void) => void;
  writeFile: (name: string, data: Uint8Array) => Promise<void>;
  exec: (args: string[]) => Promise<number>;
  readFile: (name: string) => Promise<Uint8Array | ArrayBuffer>;
  deleteFile: (name: string) => Promise<void>;
};

async function loadBrowserFFmpeg(): Promise<BrowserFFmpeg> {
  const existing = (
    window as unknown as { FFmpegWASM?: { FFmpeg: new () => BrowserFFmpeg } }
  ).FFmpegWASM;
  if (existing) return new existing.FFmpeg();
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/umd/ffmpeg.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("بارگذاری موتور ویدیو ممکن نشد."));
    document.head.appendChild(script);
  });
  const globalFFmpeg = (
    window as unknown as { FFmpegWASM: { FFmpeg: new () => BrowserFFmpeg } }
  ).FFmpegWASM;
  return new globalFFmpeg.FFmpeg();
}

function parseTime(value: string): number {
  const clean = value.trim().replace(",", ".");
  const parts = clean.split(":");
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
  }
  return Number(clean) || 0;
}

function parseSrt(input: string): SubtitleCue[] {
  return input
    .replace(/\r/g, "")
    .split(/\n\n+/)
    .flatMap((block) => {
      const lines = block.split("\n").filter(Boolean);
      const timing = lines.find((line) => line.includes("-->"));
      if (!timing) return [];
      const [startText, endText] = timing.split("-->").map((value) => value.trim());
      const start = parseTime(startText);
      const end = parseTime(endText?.split(" ")[0] ?? "0");
      const index = lines.indexOf(timing);
      return [{ start, end, text: lines.slice(index + 1).join("\n") }];
    });
}

export default function ReelsEditor({
  tenantName,
  tenantLogo,
  settings,
}: {
  tenantName: string;
  tenantLogo: string | null;
  settings?: {
    showLogo: boolean;
    logoPosition: "top-left"|"top-right"|"bottom-left"|"bottom-right";
    logoSize: number;
    logoOpacity: number;
    maxDuration: number;
    textFont: string;
    textSize: number;
    textColor: string;
    subtitleFont: string;
    subtitleSize: number;
    subtitleColor: string;
  };
}) {
  const ffmpegRef = useRef<BrowserFFmpeg | null>(null);
  const subtitleFont = settings?.subtitleFont ?? "Vazirmatn, Arial";
  const subtitleSize = settings?.subtitleSize ?? 34;
  const subtitleColor = settings?.subtitleColor ?? "#ffffff";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [logoUrl, setLogoUrl] = useState(tenantLogo ?? "");
  const [logoSize, setLogoSize] = useState(settings?.logoSize ?? 96);
  const [logoOpacity, setLogoOpacity] = useState(settings?.logoOpacity ?? 90);
  const [logoPosition] = useState(settings?.logoPosition ?? "top-right");
  const [showLogo] = useState(settings?.showLogo ?? true);
  const [text, setText] = useState(tenantName);
  const [textColor, setTextColor] = useState(settings?.textColor ?? "#ffffff");
  const [fontSize, setFontSize] = useState(settings?.textSize ?? 42);
  const [fontFamily, setFontFamily] = useState(settings?.textFont ?? "Vazirmatn, Arial");
  const [shadow, setShadow] = useState(true);
  const [subtitles, setSubtitles] = useState<SubtitleCue[]>([]);
  const [status, setStatus] = useState("");
  const [outputUrl, setOutputUrl] = useState("");
  const [processing, setProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [uploadPercent, setUploadPercent] = useState(0);

  async function chooseSource(file: File | undefined) {
    if (!file) return;
    setSourceName(file.name);
    setOutputUrl("");
    setProcessing(true);
    setStatus("در حال خواندن و تبدیل ویدیو...");
    setProgressPercent(0);
    try {
      if (!ffmpegRef.current) ffmpegRef.current = await loadBrowserFFmpeg();
      const ffmpeg = ffmpegRef.current;
      if (!ffmpeg.loaded) {
        await ffmpeg.load({
          coreURL: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js",
          wasmURL: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm",
        });
      }
      ffmpeg.on("progress", ({ progress }) =>
        setProgressPercent(Math.max(0, Math.min(100, Math.round(progress * 100))))
      );
      const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g,"") || "input";
      await ffmpeg.writeFile(`input.${extension}`, new Uint8Array(await file.arrayBuffer()));
      await ffmpeg.exec([
        "-i", `input.${extension}`,
        "-t", String(settings?.maxDuration ?? 180),
        "-an", "-vf", "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
        "-movflags", "faststart", "source.mp4",
      ]);
      const data = await ffmpeg.readFile("source.mp4");
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
      setSourceUrl(URL.createObjectURL(new Blob([new Uint8Array(bytes).buffer], { type: "video/mp4" })));
      await ffmpeg.deleteFile(`input.${extension}`).catch(() => undefined);
      setStatus("ویدیو آماده پردازش و ویرایش است.");
    } catch {
      setStatus("تبدیل ویدیو روی مرورگر ممکن نشد. فرمت فایل را بررسی کنید.");
    } finally {
      setProcessing(false);
    }
  }

  function chooseLogo(file: File | undefined) {
    if (!file) return;
    setLogoUrl(URL.createObjectURL(file));
  }

  async function loadSubtitle(file: File | undefined) {
    if (!file) return;
    setSubtitles(parseSrt(await file.text()));
  }

  function drawCover(
    context: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    width: number,
    height: number,
  ) {
    const sourceWidth = video.videoWidth || 1;
    const sourceHeight = video.videoHeight || 1;
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const cropWidth = width / scale;
    const cropHeight = height / scale;
    const sx = (sourceWidth - cropWidth) / 2;
    const sy = (sourceHeight - cropHeight) / 2;
    context.drawImage(video, sx, sy, cropWidth, cropHeight, 0, 0, width, height);
  }

  async function processAndRecord() {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || !sourceUrl) {
      setStatus("ابتدا ویدیوی اصلی را انتخاب کنید.");
      return;
    }
    setProcessing(true);
    setStatus("در حال پردازش روی مرورگر...");
    setOutputUrl("");
    if (!ffmpegRef.current) ffmpegRef.current = await loadBrowserFFmpeg();

    const width = 720;
    const height = 1280;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      setProcessing(false);
      setStatus("Canvas در مرورگر پشتیبانی نمی‌شود.");
      return;
    }

    const logo = logoUrl ? new Image() : null;
    if (logo) {
      logo.crossOrigin = "anonymous";
      logo.src = logoUrl;
      await logo.decode().catch(() => null);
    }

    video.currentTime = 0;
    await new Promise((resolve) => {
      video.onseeked = () => resolve(null);
      if (video.readyState >= 1) resolve(null);
    });

    const canvasStream = canvas.captureStream(30);
    const capture = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const sourceStream =
      capture.captureStream?.() ?? capture.mozCaptureStream?.();
    const audioTracks = sourceStream?.getAudioTracks() ?? [];
    const stream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioTracks,
    ]);
    const supportedMime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = supportedMime
      ? new MediaRecorder(stream, { mimeType: supportedMime, videoBitsPerSecond: 2_500_000 })
      : new MediaRecorder(stream, { videoBitsPerSecond: 2_500_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const finished = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    });

    let animation = 0;
    const render = () => {
      context.clearRect(0, 0, width, height);
      drawCover(context, video, width, height);
      if (showLogo && logo?.complete && logo.naturalWidth) {
        context.save();
        context.globalAlpha = logoOpacity / 100;
        const logoHeight = logoSize;
        const logoWidth = logoHeight * (logo.naturalWidth / logo.naturalHeight);
        const logoX =
          logoPosition.includes("left") ? 38 : width - logoWidth - 38;
        const logoY =
          logoPosition.startsWith("top") ? 38 : height - logoHeight - 38;
        context.drawImage(logo, logoX, logoY, logoWidth, logoHeight);
        context.restore();
      }
      context.save();
      context.font = `700 ${fontSize}px ${fontFamily}`;
      context.fillStyle = textColor;
      context.textAlign = "right";
      context.direction = "rtl";
      if (shadow) {
        context.shadowColor = "rgba(0,0,0,.75)";
        context.shadowBlur = 8;
      }
      context.fillText(text, width - 38, height - 150);
      context.restore();

      const cue = subtitles.find(
        (item) => video.currentTime >= item.start && video.currentTime <= item.end,
      );
      if (cue) {
        context.save();
        context.font = `700 ${subtitleSize}px ${subtitleFont}`;
        context.fillStyle = subtitleColor;
        context.textAlign = "center";
        context.direction = "rtl";
        context.shadowColor = "rgba(0,0,0,.9)";
        context.shadowBlur = shadow ? 10 : 0;
        const lines = cue.text.split("\n");
        lines.forEach((line, index) =>
          context.fillText(line, width / 2, height - 70 - (lines.length - index - 1) * 44),
        );
        context.restore();
      }
      animation = requestAnimationFrame(render);
    };

    recorder.start(1000);
    render();
    await video.play();
    await new Promise<void>((resolve) => {
      video.onended = () => resolve();
    });
    cancelAnimationFrame(animation);
    recorder.stop();
    const blob = await finished;
    setStatus("در حال تبدیل فایل نهایی به MP4 H.264...");
    const ffmpeg = ffmpegRef.current;
    if (!ffmpeg) return;
    await ffmpeg.writeFile("edited.webm", new Uint8Array(await blob.arrayBuffer()));
    await ffmpeg.exec([
      "-i", "edited.webm",
      "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k", "-movflags", "faststart",
      "edited.mp4",
    ]);
    const mp4Data = await ffmpeg.readFile("edited.mp4");
    const mp4Bytes = mp4Data instanceof Uint8Array ? mp4Data : new Uint8Array(mp4Data as ArrayBuffer);
    const mp4Blob = new Blob([new Uint8Array(mp4Bytes).buffer], { type: "video/mp4" });
    await ffmpeg.deleteFile("edited.webm").catch(() => undefined);
    await ffmpeg.deleteFile("edited.mp4").catch(() => undefined);
    const url = URL.createObjectURL(mp4Blob);
    setOutputUrl(url);
    setStatus("فایل MP4 فشرده‌شده آماده است.");
    setProcessing(false);
  }

  async function uploadProcessed() {
    if (!outputUrl) return;
    setProcessing(true);
    setUploadPercent(0);
    setStatus("در حال آپلود فایل نهایی...");
    const response = await fetch(outputUrl);
    const blob = await response.blob();
    const path = `reels/${crypto.randomUUID()}.mp4`;
    const result = await uploadBlobDirect(
      blob,
      "products",
      path,
      "video/mp4",
      setUploadPercent,
    );
    if (result.error) {
      setStatus(result.error);
      setProcessing(false);
      return;
    }
    const input = document.querySelector<HTMLInputElement>('input[name="video_url"]');
    if (input) input.value = result.url;
    setStatus("آپلود شد؛ عنوان ریلز را ذخیره کنید.");
    setProcessing(false);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <canvas
          ref={canvasRef}
          className="mx-auto aspect-[9/16] max-h-[620px] w-full max-w-[348px] rounded-3xl border border-white/10 bg-black"
        />
        <video
          ref={videoRef}
          className="hidden"
          controls={false}
          onLoadedMetadata={() => {
            const canvas = canvasRef.current;
            if (canvas) {
              canvas.width = 720;
              canvas.height = 1280;
              const context = canvas.getContext("2d");
              if (context) context.fillStyle = "#111";
              context?.fillRect(0, 0, 720, 1280);
            }
          }}
          src={sourceUrl}
        />
      </div>
      <div className="space-y-4">
        <label className="block text-sm text-[#c5c1b6]">
          ویدیو منبع
          <input
            accept="video/mp4,video/webm,video/quicktime"
            className="mt-2 block w-full text-sm"
            onChange={(event) => chooseSource(event.target.files?.[0])}
            type="file"
          />
        </label>
        <label className="block text-sm text-[#c5c1b6]">
          لوگو
          <input
            accept="image/png,image/jpeg,image/webp"
            className="mt-2 block w-full text-sm"
            onChange={(event) => chooseLogo(event.target.files?.[0])}
            type="file"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-[#c5c1b6]">
            اندازه لوگو
            <input className="mt-1 w-full" max={180} min={40} onChange={(event) => setLogoSize(Number(event.target.value))} type="range" value={logoSize} />
          </label>
          <label className="text-xs text-[#c5c1b6]">
            شفافیت
            <input className="mt-1 w-full" max={100} min={10} onChange={(event) => setLogoOpacity(Number(event.target.value))} type="range" value={logoOpacity} />
          </label>
        </div>
        <label className="block text-sm text-[#c5c1b6]">
          متن روی ویدیو
          <input className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2" onChange={(event) => setText(event.target.value)} value={text} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-[#c5c1b6]">
            فونت
            <select className="mt-1 w-full rounded-lg border border-white/10 bg-[#10100f] px-2 py-2" onChange={(event) => setFontFamily(event.target.value)} value={fontFamily}>
              <option value="Vazirmatn, Arial">Vazirmatn</option>
              <option value="Tahoma, Arial">Tahoma</option>
              <option value="Arial, sans-serif">Arial</option>
              <option value="Georgia, serif">Georgia</option>
            </select>
          </label>
          <label className="text-xs text-[#c5c1b6]">
            رنگ
            <input className="mt-1 h-9 w-full" onChange={(event) => setTextColor(event.target.value)} type="color" value={textColor} />
          </label>
        </div>
        <label className="block text-sm text-[#c5c1b6]">
          سایز متن: {fontSize}
          <input className="mt-1 w-full" max={72} min={24} onChange={(event) => setFontSize(Number(event.target.value))} type="range" value={fontSize} />
        </label>
        <label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
          <input checked={shadow} onChange={(event) => setShadow(event.target.checked)} type="checkbox" /> سایه متن
        </label>
        <label className="block text-sm text-[#c5c1b6]">
          زیرنویس SRT/VTT
          <input accept=".srt,.vtt,text/vtt" className="mt-2 block w-full text-sm" onChange={(event) => void loadSubtitle(event.target.files?.[0])} type="file" />
        </label>
        {(processing || uploadPercent > 0) ? (
          <div>
            <p className="text-xs text-[#d6ad56]">
              {uploadPercent > 0 ? `در حال آپلود نهایی: ${uploadPercent}%` : `${status} ${progressPercent}%`}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#d6ad56] transition-all" style={{ width: `${uploadPercent > 0 ? uploadPercent : progressPercent}%` }} />
            </div>
          </div>
        ) : null}
        <button disabled={processing} className="w-full rounded-xl bg-[#d6ad56] px-4 py-3 text-sm font-semibold text-[#151514] disabled:opacity-50" onClick={() => void processAndRecord()} type="button">
          ساخت و فشرده‌سازی روی مرورگر
        </button>
        {outputUrl ? (
          <button disabled={processing} className="w-full rounded-xl border border-[#d6ad56]/30 px-4 py-3 text-sm text-[#e2c16d]" onClick={() => void uploadProcessed()} type="button">
            آپلود فایل نهایی
          </button>
        ) : null}
        {sourceName ? <p className="text-xs text-[#969387]">{sourceName}</p> : null}
        {status ? <p className="text-xs text-[#d6ad56]">{status}</p> : null}
      </div>
    </div>
  );
}
