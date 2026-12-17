"use client";

import { useEffect, useRef } from "react";
import { POST_H, POST_W } from "@/post/settings";

interface Props {
  /** Pass a new function to draw again. */
  draw: (canvas: HTMLCanvasElement) => void;
  /** Fonts the drawing uses, like "700 40px Inter". Pass the same function each time. */
  fonts: () => string[];
  label: string;
  /** Gets the canvas once it shows the latest drawing, and null while it doesn't. */
  onDrawn: (canvas: HTMLCanvasElement | null) => void;
}

/** A post, drawn at full export size and scaled down to fit the screen. */
export function PostCanvas({ draw, fonts, label, onDrawn }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stale = false;
    // The canvas doesn't wait for web fonts by itself.
    Promise.all(fonts().map((f) => document.fonts.load(f)))
      .catch(() => {})
      .then(() => {
        if (stale || !ref.current) return;
        draw(ref.current);
        onDrawn(ref.current);
      });
    return () => {
      stale = true;
      onDrawn(null);
    };
  }, [draw, fonts, onDrawn]);

  return (
    <canvas
      ref={ref}
      width={POST_W}
      height={POST_H}
      role="img"
      aria-label={label}
      className="block h-auto w-full min-w-0 rounded-md border border-line shadow-sm"
    />
  );
}
