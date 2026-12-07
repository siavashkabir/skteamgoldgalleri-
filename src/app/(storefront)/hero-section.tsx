"use client";

import { useRef, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import type { BusinessHeroStyle } from "@/lib/business-categories";

const SCENES: Record<
  BusinessHeroStyle,
  { glyphs: [string, string, string]; background: string }
> = {
  jewel: {
    glyphs: ["◈", "✧", "✦"],
    background:
      "radial-gradient(ellipse at 75% 45%, color-mix(in srgb, var(--color-primary) 22%, transparent), transparent 40%), linear-gradient(130deg, var(--color-card) 5%, var(--color-bg) 72%)",
  },
  tech: {
    glyphs: ["⚙", "⬡", "✚"],
    background:
      "repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 7%, transparent) 0 2px, transparent 2px 28px), linear-gradient(160deg, var(--color-card), var(--color-bg))",
  },
  wellness: {
    glyphs: ["✚", "❋", "◌"],
    background:
      "radial-gradient(circle at 20% 30%, color-mix(in srgb, var(--color-accent) 25%, transparent), transparent 45%), radial-gradient(circle at 80% 70%, color-mix(in srgb, var(--color-primary) 16%, transparent), transparent 45%), var(--color-bg)",
  },
  learn: {
    glyphs: ["♪", "✎", "∑"],
    background:
      "linear-gradient(transparent 31px, color-mix(in srgb, var(--color-primary) 10%, transparent) 32px) 0 0 / 100% 32px, linear-gradient(120deg, var(--color-card), var(--color-bg))",
  },
  retail: {
    glyphs: ["❖", "◇", "✦"],
    background:
      "radial-gradient(circle at 85% 20%, color-mix(in srgb, var(--color-primary) 12%, transparent), transparent 40%), linear-gradient(180deg, var(--color-card), var(--color-bg))",
  },
  auto: {
    glyphs: ["⚙", "➤", "◎"],
    background:
      "linear-gradient(115deg, transparent 55%, color-mix(in srgb, var(--color-primary) 16%, transparent) 55.2%, transparent 70%), linear-gradient(160deg, var(--color-card), var(--color-bg))",
  },
  building: {
    glyphs: ["⌂", "▦", "◫"],
    background:
      "linear-gradient(90deg, color-mix(in srgb, var(--color-primary) 8%, transparent) 1px, transparent 1px) 0 0 / 48px 48px, linear-gradient(0deg, color-mix(in srgb, var(--color-primary) 8%, transparent) 1px, transparent 1px) 0 0 / 48px 48px, var(--color-bg)",
  },
  food: {
    glyphs: ["✺", "❂", "◔"],
    background:
      "radial-gradient(circle at 70% 40%, color-mix(in srgb, var(--color-accent) 28%, transparent), transparent 42%), linear-gradient(140deg, var(--color-card), var(--color-bg))",
  },
  beauty: {
    glyphs: ["❀", "✿", "◌"],
    background:
      "radial-gradient(ellipse at 25% 20%, color-mix(in srgb, var(--color-accent) 24%, transparent), transparent 45%), radial-gradient(ellipse at 80% 80%, color-mix(in srgb, var(--color-primary) 14%, transparent), transparent 45%), var(--color-bg)",
  },
  craft: {
    glyphs: ["❋", "✂", "◈"],
    background:
      "repeating-radial-gradient(circle at 80% 50%, color-mix(in srgb, var(--color-primary) 9%, transparent) 0 2px, transparent 2px 36px), linear-gradient(135deg, var(--color-card), var(--color-bg))",
  },
};

export type HeroSectionProps = {
  heroStyle: BusinessHeroStyle;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  ctaHref: string;
  ctaLabel: string;
  imageUrl?: string | null;
  imageAlt?: string;
  align?: "start" | "center" | "end";
  size?: "sm" | "md" | "lg";
};

export default function HeroSection({
  heroStyle,
  badge,
  title,
  subtitle,
  description,
  ctaHref,
  ctaLabel,
  imageUrl,
  imageAlt = "",
  align = "start",
  size = "md",
}: HeroSectionProps) {
  const alignClassName =
    align === "center"
      ? "mx-auto text-center"
      : align === "end"
        ? "ms-auto text-end"
        : "";
  const descriptionAlignClassName =
    align === "center" ? "mx-auto" : align === "end" ? "ms-auto" : "";
  const titleSizeClassName =
    size === "sm"
      ? "text-3xl sm:text-4xl lg:text-5xl"
      : size === "lg"
        ? "text-4xl sm:text-6xl lg:text-7xl"
        : "text-4xl sm:text-5xl lg:text-6xl";
  const ref = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const scene = SCENES[heroStyle];
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const backgroundY = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const glyphY = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, 50]);

  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const rotateX = useSpring(tiltX, { stiffness: 120, damping: 14 });
  const rotateY = useSpring(tiltY, { stiffness: 120, damping: 14 });

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion) return;
    const box = event.currentTarget.getBoundingClientRect();
    tiltY.set(((event.clientX - box.left) / box.width - 0.5) * 18);
    tiltX.set(-((event.clientY - box.top) / box.height - 0.5) * 18);
  }

  function resetTilt() {
    tiltX.set(0);
    tiltY.set(0);
  }

  const fadeUp = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 24 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, delay, ease: "easeOut" as const },
        };

  return (
    <section
      className="relative isolate overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-bg)]"
      ref={ref}
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-[15%] -top-[15%] -z-10"
        style={{ background: scene.background, y: reduceMotion ? 0 : backgroundY }}
      />
      {scene.glyphs.map((glyph, index) => (
        <motion.span
          animate={reduceMotion ? undefined : { y: [0, -14, 0], rotate: [0, 6, 0] }}
          aria-hidden="true"
          className="pointer-events-none absolute -z-10 select-none text-[var(--color-primary)]/30"
          key={glyph}
          style={{
            fontSize: `${5 - index}rem`,
            left: `${[8, 46, 30][index]}%`,
            top: `${[14, 66, 38][index]}%`,
            y: reduceMotion ? 0 : glyphY,
          }}
          transition={{ duration: 5 + index * 1.5, repeat: Infinity, ease: "easeInOut" }}
        >
          {glyph}
        </motion.span>
      ))}

      <motion.div
        className="mx-auto grid min-h-[440px] max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 md:grid-cols-[1.15fr_0.85fr] md:py-20 lg:min-h-[520px]"
        style={{ y: reduceMotion ? 0 : contentY }}
      >
        <div className={`max-w-2xl ${alignClassName}`}>
          <motion.p
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/[0.07] px-4 py-2 text-xs font-medium text-[var(--color-primary)] backdrop-blur"
            {...fadeUp(0)}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
            {badge}
          </motion.p>
          <motion.h1
            className={`${titleSizeClassName} font-semibold leading-[1.5] tracking-tight text-[var(--color-text)]`}
            {...fadeUp(0.1)}
          >
            {title}
            <span className="mt-1 block text-[var(--color-primary)]">{subtitle}</span>
          </motion.h1>
          <motion.p
            className={`mt-5 max-w-xl ${descriptionAlignClassName} text-sm leading-8 text-[var(--color-text)]/65 sm:text-base`}
            {...fadeUp(0.2)}
          >
            {description}
          </motion.p>
          <motion.div className="mt-8" {...fadeUp(0.3)}>
            <Link
              className="inline-block rounded-xl bg-[var(--color-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--color-bg)] shadow-[0_12px_30px_color-mix(in_srgb,var(--color-primary)_25%,transparent)] transition hover:brightness-110"
              href={ctaHref}
            >
              {ctaLabel}
            </Link>
          </motion.div>
        </div>

        <div
          className="relative mx-auto h-[260px] w-full max-w-[410px] sm:h-[330px]"
          onPointerLeave={resetTilt}
          onPointerMove={handlePointerMove}
          style={{ perspective: 900 }}
        >
          <motion.div
            className="glass-panel absolute inset-0 flex items-center justify-center overflow-hidden rounded-[2rem]"
            style={{
              rotateX: reduceMotion ? 0 : rotateX,
              rotateY: reduceMotion ? 0 : rotateY,
              transformStyle: "preserve-3d",
            }}
          >
            {imageUrl ? (
              <>
                <Image
                  alt={imageAlt}
                  className="object-cover"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 410px"
                  src={imageUrl}
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />
              </>
            ) : (
              <span
                aria-hidden="true"
                className="text-8xl font-extralight text-[var(--color-primary)] sm:text-9xl"
                style={{ transform: "translateZ(60px)" }}
              >
                {scene.glyphs[0]}
              </span>
            )}
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
