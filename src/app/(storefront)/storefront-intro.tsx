"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { StorefrontIntroSettings } from "@/lib/storefront-intro";
import { Motif } from "./storefront-decoration";

export default function StorefrontIntro({
  settings,
  storeId,
  name,
  logoUrl,
  preview = false,
  onFinish,
}: {
  settings: StorefrontIntroSettings;
  storeId: string;
  name: string;
  logoUrl: string | null;
  preview?: boolean;
  onFinish?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [soundError, setSoundError] = useState("");

  useEffect(() => {
    if ((!settings.enabled && !preview) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onFinish?.();
      return;
    }
    if (!preview) {
      try {
        const key = `storefront-intro:${storeId}`;
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "shown");
      } catch {
        console.warn("Storefront intro session preference could not be saved.");
      }
    }
    const show = window.setTimeout(() => setVisible(true), 0);
    const exit = window.setTimeout(() => setLeaving(true), settings.duration * 1000 - 700);
    const finish = window.setTimeout(() => {
      setVisible(false);
      onFinish?.();
    }, settings.duration * 1000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(exit);
      window.clearTimeout(finish);
    };
  }, [onFinish, preview, settings.duration, settings.enabled, storeId]);

  if (!visible) return null;
  const [scene, motion] = settings.style.split("-");

  async function playSound() {
    try {
      const context = new AudioContext();
      await context.resume();
      const start = context.currentTime;
      const base = settings.industry === "medical" ? 440 : settings.industry === "automotive" ? 220 : 330;
      [1, 1.5, 2].forEach((ratio, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = base * ratio;
        gain.gain.setValueAtTime(0.0001, start + index * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.025, start + index * 0.12 + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + index * 0.12 + 0.7);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start + index * 0.12);
        oscillator.stop(start + index * 0.12 + 0.75);
      });
      window.setTimeout(() => { void context.close(); }, 1200);
      setSoundError("");
    } catch {
      setSoundError("پخش صدا در این مرورگر ممکن نشد.");
    }
  }

  return (
    <div aria-label={`ورود به ${name}`} className={`store-intro intro-scene-${scene} intro-motion-${motion} ${leaving ? "intro-leaving" : ""}`}>
      <div aria-hidden="true" className="intro-atmosphere" />
      <div aria-hidden="true" className="intro-orbit intro-orbit-one" />
      <div aria-hidden="true" className="intro-orbit intro-orbit-two" />
      <svg aria-hidden="true" className="intro-motif" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" viewBox="0 0 48 48">
        <Motif industry={settings.industry} motif={1} />
      </svg>
      <div className="intro-content">
        <div className="intro-mark">
          {logoUrl ? (
            <Image alt="" className="object-contain" height={112} src={logoUrl} unoptimized width={112} />
          ) : (
            <svg aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" viewBox="0 0 48 48">
              <Motif industry={settings.industry} motif={0} />
            </svg>
          )}
        </div>
        <p>{name}</p>
        <span className="intro-line" />
      </div>
      <div className="intro-actions">
        {settings.sound ? <button onClick={playSound} type="button">پخش صدا</button> : null}
        <button onClick={() => { setVisible(false); onFinish?.(); }} type="button">رد کردن</button>
        {soundError ? <span role="alert">{soundError}</span> : null}
      </div>
    </div>
  );
}
