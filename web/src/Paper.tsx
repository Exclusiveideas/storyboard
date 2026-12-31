import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Shot } from "../../board/board.ts";
import { id, type Tool } from "../../board/change.ts";
import type { Here } from "../../board/message.ts";
import { Frame } from "./Frame.tsx";
import { OtherPencil, pointer } from "./icons.tsx";
import { high, thin, touches, wide, type Drawn } from "./ink.ts";
import { of } from "./People.tsx";

type Props = {
  shot: Shot;
  tool: Tool | "eraser";
  label: string;
  locked?: boolean;
  others?: { site: string; name: string; colour: string; here: Here }[];
  onDraw: (tool: Tool, points: number[]) => void;
  onRub?: (lines: string[]) => void;
  /** Called while the pencil moves, so others can see it. */
  onHere?: (here: Omit<Here, "shot">) => void;
  children?: ReactNode;
};

/** A sheet you can draw on, with everyone else's pencils over it. */
export function Paper({ shot, tool, label, locked, others = [], onDraw, onRub, onHere, children }: Props) {
  const [line, setLine] = useState<number[] | null>(null);
  const [rubbed, setRubbed] = useState<Set<string>>(new Set());
  const sheet = useRef<HTMLDivElement>(null);
  const told = useRef(0);

  const spot = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = sheet.current!.getBoundingClientRect();
    const fit = (n: number, most: number) => Math.round(Math.max(-50, Math.min(most + 50, n * most)));
    return [fit((e.clientX - box.left) / box.width, wide), fit((e.clientY - box.top) / box.height, high)];
  };

  const rub = (at: [number, number]) => {
    const hit = shot.lines.filter((l) => touches(l, ...at)).map((l) => id(l.site, l.count));
    if (hit.length) setRubbed((old) => new Set([...old, ...hit]));
  };

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || locked) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    (document.activeElement as HTMLElement | null)?.blur();
    setLine(spot(e));
    if (tool === "eraser") rub(spot(e));
  };

  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    let points = line;
    if (line) {
      // The browser joins fast movements into one event. Take them apart again.
      const steps = e.nativeEvent.getCoalescedEvents?.() ?? [];
      const all = (steps.length ? steps : [e]).map(spot);
      if (tool === "eraser") all.forEach(rub);
      else setLine((points = [...line, ...all.flat()].slice(0, 4000)));
    }
    if (!onHere || Date.now() - told.current < 50) return;
    told.current = Date.now();
    const drawing = points && tool !== "eraser" ? { line: { tool, points: thin(points) } } : {};
    onHere({ pencil: spot(e), ...drawing });
  };

  const up = (e: PointerEvent, keep: boolean) => {
    if (!e.isPrimary || !line) return;
    if (keep && tool === "eraser") onRub?.([...rubbed]);
    else if (keep && tool !== "eraser") onDraw(tool, thin(line));
    setLine(null);
    setRubbed(new Set());
    onHere?.({ pencil: spot(e) });
  };

  const lines: Drawn[] = shot.lines.filter((l) => !rubbed.has(id(l.site, l.count)));
  for (const o of others) if (o.here.line) lines.push(o.here.line);
  if (line && tool !== "eraser") lines.push({ tool, points: line });

  return (
    <div
      className="sheet"
      ref={sheet}
      style={{ cursor: locked ? "default" : pointer(tool) }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => up(e, true)}
      onPointerCancel={(e) => up(e, false)}
    >
      {children}
      <Frame lines={lines} label={label} />
      {others.map(({ site, name, colour, here: { pencil } }) => {
        if (!pencil) return null;
        const [x, y] = pencil;
        return (
          <span
            key={site}
            className={x > wide * 0.84 ? "other left" : "other"}
            style={{ left: `${(x / wide) * 100}%`, top: `${(y / high) * 100}%`, ...of(colour) }}
          >
            <OtherPencil colour={colour} />
            <b>{name}</b>
          </span>
        );
      })}
    </div>
  );
}
