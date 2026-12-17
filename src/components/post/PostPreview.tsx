"use client";

import { useCallback } from "react";
import { PostCanvas } from "./PostCanvas";
import { drawPost, type PostContent, type PostTemplate } from "@/post/draw";
import { cardSans, cardSerif } from "@/post/fonts";
import { EXPORT_SCALE } from "@/post/settings";

const appFont = () => getComputedStyle(document.body).fontFamily;
const fonts = () => [
  ...[appFont(), cardSans].flatMap((f) => [400, 500, 600, 700].map((w) => `${w} 40px ${f}`)),
  `400 40px ${cardSerif}`,
];

interface Props {
  template: PostTemplate;
  content: PostContent;
  onDrawn: (canvas: HTMLCanvasElement | null) => void;
}

/** A metrics post in the chosen template. */
export function PostPreview({ template, content, onDrawn }: Props) {
  const draw = useCallback(
    (canvas: HTMLCanvasElement) => drawPost(canvas, template, content, { app: appFont(), cardSans, cardSerif }, EXPORT_SCALE),
    [template, content],
  );
  return (
    <PostCanvas
      draw={draw}
      fonts={fonts}
      label={`${content.headline}: ${content.tiles.map((t) => `${t.name} ${t.count}`).join(", ")}`}
      onDrawn={onDrawn}
    />
  );
}
