"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

export type ReelItem = {
  id: string;
  title: string;
  videoUrl: string;
  caption: string;
};

export default function ReelsPlayer({
  reels,
  storeName,
  logoUrl,
  settings,
}: {
  reels: ReelItem[];
  storeName: string;
  logoUrl: string | null;
  settings: {
    showLogo: boolean;
    logoPosition: string;
    logoSize: number;
    logoOpacity: number;
    showPreroll: boolean;
    showPostroll: boolean;
    allowDownload: boolean;
  };
}) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<"preroll" | "video" | "postroll">(
    settings.showPreroll ? "preroll" : "video",
  );
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reel = reels[active];

  useEffect(() => {
    if (phase !== "preroll") return;
    const timer = window.setTimeout(() => setPhase("video"), 2200);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "video") return;
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = speed;
    video.muted = muted;
  }, [muted, phase, speed]);

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      await video.play();
      setPlaying(true);
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  function skip(seconds: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
  }

  async function fullscreen() {
    await videoRef.current?.parentElement?.requestFullscreen();
  }

  if (!reel) return null;

  return (
    <section className="mx-auto max-w-md px-4 py-8">
      <div className="relative aspect-[9/16] overflow-hidden rounded-[2rem] border border-[var(--color-border)]/10 bg-black shadow-2xl">
        {phase === "preroll" ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80">
            <div className="reel-brand-preroll text-center">
              {settings.showLogo && logoUrl ? (
                <Image alt="" className="mx-auto h-28 w-28 rounded-3xl object-contain" height={112} src={logoUrl} unoptimized width={112} />
              ) : (
                <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-3xl bg-[var(--color-primary)] text-4xl text-[var(--color-bg)]">ت</div>
              )}
              <p className="mt-5 text-xl font-bold text-white">{storeName}</p>
            </div>
          </div>
        ) : null}
        {phase !== "postroll" ? (
          <video
            ref={videoRef}
            className="h-full w-full object-contain"
            onEnded={() =>
              setPhase(settings.showPostroll ? "postroll" : "video")
            }
            onPause={() => setPlaying(false)}
            onPlay={() => setPlaying(true)}
            playsInline
            preload="metadata"
            src={reel.videoUrl}
          />
        ) : null}
        {phase === "postroll" ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-gradient-to-b from-black/40 to-black">
            <div className="reel-brand-postroll text-center">
              {settings.showLogo && logoUrl ? (
                <Image alt="" className="mx-auto h-24 w-24 rounded-3xl object-contain" height={96} src={logoUrl} unoptimized width={96} />
              ) : null}
              <p className="mt-4 text-2xl font-bold text-white">{storeName}</p>
              <p className="mt-2 text-sm text-white/70">از دیدن شما ممنونیم</p>
            </div>
          </div>
        ) : null}
        {phase === "video" ? (
          <>
          {settings.showLogo && logoUrl ? (
            <Image
              alt=""
              className={`absolute z-[5] object-contain ${
                settings.logoPosition.includes("left") ? "left-4" : "right-4"
              } ${
                settings.logoPosition.startsWith("top") ? "top-4" : "bottom-24"
              }`}
              style={{
                height: settings.logoSize,
                width: settings.logoSize,
                opacity: settings.logoOpacity / 100,
              }}
              height={settings.logoSize}
              src={logoUrl}
              unoptimized
              width={settings.logoSize}
            />
          ) : null}
          <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 px-4 pb-4 pt-16">
            <p className="text-sm font-semibold text-white">{reel.title}</p>
            {reel.caption ? <p className="mt-1 text-xs leading-5 text-white/70">{reel.caption}</p> : null}
            <div className="mt-3 flex items-center gap-2 text-white">
              <button aria-label="پخش یا توقف" className="rounded-full bg-[var(--color-surface)]/15 px-3 py-2" onClick={() => void togglePlay()} type="button">{playing ? "Ⅱ" : "▶"}</button>
              <button className="rounded-full bg-[var(--color-surface)]/10 px-3 py-2 text-xs" onClick={() => skip(-5)} type="button">−۵</button>
              <button className="rounded-full bg-[var(--color-surface)]/10 px-3 py-2 text-xs" onClick={() => skip(5)} type="button">+۵</button>
              <select aria-label="سرعت پخش" className="rounded-full bg-black/60 px-2 py-2 text-xs" onChange={(event) => setSpeed(Number(event.target.value))} value={speed}>
                <option value={0.75}>0.75×</option>
                <option value={1}>1×</option>
                <option value={1.25}>1.25×</option>
                <option value={1.5}>1.5×</option>
                <option value={2}>2×</option>
              </select>
              <button aria-label="قطع صدا" className="rounded-full bg-[var(--color-surface)]/10 px-3 py-2" onClick={() => setMuted((value) => !value)} type="button">{muted ? "🔇" : "🔊"}</button>
              <button aria-label="تمام‌صفحه" className="mr-auto rounded-full bg-[var(--color-surface)]/10 px-3 py-2" onClick={() => void fullscreen()} type="button">⛶</button>
              {settings.allowDownload ? (
                <a aria-label="دانلود ویدیو" className="rounded-full bg-[var(--color-surface)]/10 px-3 py-2" download href={reel.videoUrl}>↓</a>
              ) : null}
            </div>
          </div>
          </>
        ) : null}
      </div>
      {reels.length > 1 ? (
        <div className="mt-4 flex justify-center gap-2">
          {reels.map((item, index) => (
            <button
              aria-label={item.title}
              className={`h-2 rounded-full transition ${index === active ? "w-8 bg-[var(--color-primary)]" : "w-2 bg-[var(--color-surface)]/20"}`}
              key={item.id}
              onClick={() => {
                setActive(index);
                setPhase(settings.showPreroll ? "preroll" : "video");
                setPlaying(false);
              }}
              type="button"
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
