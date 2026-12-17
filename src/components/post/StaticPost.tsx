"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertCircle, Download, Loader2, Shuffle } from "lucide-react";
import { ColorField } from "./ColorField";
import { PostCanvas } from "./PostCanvas";
import { Button, Toast, Toolbar } from "@/components/ui";
import { downloadPng, fileDate } from "@/post/download";
import { staticText, staticTitle } from "@/post/fonts";
import { drawStatic, type StaticImages } from "@/post/static/draw";
import folder from "@/post/static/folder.png";
import { DEFAULT_COLOR, LAYOUTS, PRESET_COLORS, shuffleLayout, TAPE_MAX, TAPE_TEXT, TITLE_MAX, TITLES } from "@/post/static/options";
import tape from "@/post/static/tape.png";

const fonts = () => [`700 40px ${staticTitle}`, `500 40px ${staticText}`];

async function loadPicture(src: string): Promise<ImageBitmap> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`Picture failed (${res.status})`);
  return createImageBitmap(await res.blob());
}

const OPTION = "rounded-md border transition-colors";
const on = (selected: boolean) => (selected ? "border-primary bg-selected font-medium text-primary" : "border-control hover:bg-hover");

/** Editor for a post with a title on a folder. */
export function StaticPost() {
  const [background, setBackground] = useState(DEFAULT_COLOR);
  const [iconColor, setIconColor] = useState(DEFAULT_COLOR);
  const [highlight, setHighlight] = useState(DEFAULT_COLOR);
  /** Position in TITLES, or null for your own text. */
  const [titleIndex, setTitleIndex] = useState<number | null>(0);
  const [custom, setCustom] = useState("");
  const [layout, setLayout] = useState(0);
  const [tapeText, setTapeText] = useState(TAPE_TEXT);
  const [images, setImages] = useState<StaticImages | null>(null);
  const [failed, setFailed] = useState(false);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [toast, setToast] = useState<{ text: string } | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([loadPicture(folder.src), loadPicture(tape.src)]).then(
      ([f, t]) => setImages({ folder: f, tape: t }),
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);

  const title = titleIndex === null ? custom : TITLES[titleIndex];
  const draw = useCallback(
    (target: HTMLCanvasElement) => {
      if (images) drawStatic(target, { background, iconColor, highlight, title, layout: LAYOUTS[layout], tape: tapeText }, images, { title: staticTitle, text: staticText });
    },
    [images, background, iconColor, highlight, title, layout, tapeText],
  );

  const backgroundName = PRESET_COLORS.find((p) => p.color === background)?.name.toLowerCase() ?? background.slice(1).toLowerCase();

  async function download() {
    if (!canvas) return;
    if (!(await downloadPng(canvas, `static-${backgroundName.replace(" ", "-")}-${fileDate(new Date())}`)))
      setToast({ text: "Couldn't create the image. Try again." });
  }

  return (
    <>
      <Toolbar>
        <span className="px-1 text-muted">Pick colors, title and icon layout.</span>
        <Button variant="primary" className="ml-auto" onClick={download} disabled={!canvas || !images || (titleIndex === null && !custom.trim())}>
          <Download className="size-4" /> Download PNG
        </Button>
      </Toolbar>

      <div className="flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-auto">
        <aside
          aria-label="Editor"
          className="w-72 shrink-0 space-y-5 overflow-auto border-r border-line p-3 max-lg:w-full max-lg:overflow-visible max-lg:border-r-0 max-lg:border-b"
        >
          <ColorField label="Background" value={background} onChange={setBackground} />

          <Group label="Title">
            <div className="space-y-1">
              {TITLES.map((lines, i) => (
                <button
                  key={i}
                  onClick={() => setTitleIndex(i)}
                  aria-pressed={titleIndex === i}
                  className={`block w-full px-2.5 py-1.5 text-left ${OPTION} ${on(titleIndex === i)}`}
                >
                  {lines.join(" ")}
                </button>
              ))}
              <button
                onClick={() => setTitleIndex(null)}
                aria-pressed={titleIndex === null}
                className={`block w-full px-2.5 py-1.5 text-left ${OPTION} ${on(titleIndex === null)}`}
              >
                Custom
              </button>
              {titleIndex === null && (
                <label className="block space-y-1 pt-1 text-xs text-subtle">
                  <textarea
                    autoFocus
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    maxLength={TITLE_MAX}
                    rows={4}
                    aria-label="Your title"
                    placeholder="Your title"
                    className="block w-full resize-none rounded-md border border-control bg-white px-2.5 py-1.5 text-sm text-ink outline-none focus:border-primary"
                  />
                  <span className="flex justify-between">
                    <span>Press Enter for a new line</span>
                    <span>
                      {custom.length}/{TITLE_MAX}
                    </span>
                  </span>
                </label>
              )}
            </div>
          </Group>

          <ColorField label="Bottom highlight" value={highlight} onChange={setHighlight} />

          <ColorField label="Icon color" value={iconColor} onChange={setIconColor} />

          <Group label="Icon layout">
            <div className="flex gap-1">
              {LAYOUTS.map((_, i) => (
                <button key={i} onClick={() => setLayout(i)} aria-label={`Layout ${i + 1}`} aria-pressed={layout === i} className={`h-8 flex-1 ${OPTION} ${on(layout === i)}`}>
                  {i + 1}
                </button>
              ))}
            </div>
            <Button className="mt-2 w-full justify-center" onClick={() => setLayout((l) => shuffleLayout(l))}>
              <Shuffle className="size-4" /> Shuffle
            </Button>
          </Group>

          <Group label="Tape text">
            <input
              value={tapeText}
              onChange={(e) => setTapeText(e.target.value)}
              maxLength={TAPE_MAX}
              aria-label="Tape text"
              placeholder="Empty = no tape"
              className="h-8 w-full rounded-md border border-control bg-white px-2.5 text-sm text-ink outline-none focus:border-primary"
            />
          </Group>
        </aside>

        <div className="min-h-0 min-w-0 flex-1 overflow-auto bg-sunken p-4 max-lg:flex-none max-lg:overflow-visible">
          <div className="mx-auto max-w-[640px]">
            {images ? (
              <PostCanvas
                draw={draw}
                fonts={fonts}
                label={`${typeof title === "string" ? title : title.join(" ")}, on a folder with a ${backgroundName} background`}
                onDrawn={setCanvas}
              />
            ) : failed ? (
              <div role="alert" className="flex flex-col items-center gap-3 p-10 text-danger">
                <span className="flex items-center gap-2">
                  <AlertCircle className="size-4" /> Couldn&apos;t load the folder picture.
                </span>
                <Button onClick={load}>Try again</Button>
              </div>
            ) : (
              <Loader2 className="mx-auto mt-20 size-5 animate-spin text-muted" />
            )}
          </div>
        </div>
      </div>

      <Toast message={toast} />
    </>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section role="group" aria-label={label}>
      <h2 className="mb-1.5 text-xs text-subtle">{label}</h2>
      {children}
    </section>
  );
}
