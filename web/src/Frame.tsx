import { useEffect, useRef } from "react";
import type { Tool } from "../../board/change.ts";
import { paint } from "./ink.ts";

/** A frame's drawing, always as sharp as the screen allows. */
export function Frame({ lines, label }: { lines: { tool: Tool; points: number[] }[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef(lines);
  const drawn = useRef<typeof lines>([]);
  now.current = lines;

  useEffect(() => {
    const canvas = ref.current!;
    const watch = new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      paint(canvas, now.current);
    });
    watch.observe(canvas);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const same = lines.length === drawn.current.length && lines.every((l, i) => l === drawn.current[i]);
    if (same) return;
    drawn.current = lines;
    paint(ref.current!, lines);
  });

  return <canvas ref={ref} role="img" aria-label={label} />;
}
