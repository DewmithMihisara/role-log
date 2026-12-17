"use client";

import { useEffect, useRef } from "react";
import { drawPost, type PostContent, type PostTemplate } from "@/post/draw";
import { cardSans, cardSerif } from "@/post/fonts";
import { EXPORT_SCALE, POST_H, POST_W } from "@/post/settings";

interface Props {
  template: PostTemplate;
  content: PostContent;
  /** Gets the canvas once it shows `content`, and null while it doesn't. */
  onDrawn: (canvas: HTMLCanvasElement | null) => void;
}

/** The post itself, drawn at full export size and scaled down to fit the screen. */
export function PostPreview({ template, content, onDrawn }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stale = false;
    const fonts = { app: getComputedStyle(document.body).fontFamily, cardSans, cardSerif };
    // The canvas doesn't wait for web fonts by itself.
    Promise.all([
      ...[fonts.app, cardSans].flatMap((f) => [400, 500, 600, 700].map((w) => document.fonts.load(`${w} 40px ${f}`))),
      document.fonts.load(`400 40px ${cardSerif}`),
    ])
      .catch(() => {})
      .then(() => {
        if (stale || !ref.current) return;
        drawPost(ref.current, template, content, fonts, EXPORT_SCALE);
        onDrawn(ref.current);
      });
    return () => {
      stale = true;
      onDrawn(null);
    };
  }, [template, content, onDrawn]);

  return (
    <canvas
      ref={ref}
      width={POST_W}
      height={POST_H}
      role="img"
      aria-label={`${content.headline}: ${content.tiles.map((t) => `${t.name} ${t.count}`).join(", ")}`}
      className="block h-auto w-full min-w-0 rounded-md border border-line shadow-sm"
    />
  );
}
