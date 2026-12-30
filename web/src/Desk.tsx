import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Shot } from "../../board/board.ts";
import { id, type Tool } from "../../board/change.ts";
import type { Here } from "../../board/message.ts";
import { Caption } from "./Caption.tsx";
import { Frame } from "./Frame.tsx";
import { high, thin, touches, wide } from "./ink.ts";
import type { LiveBoard } from "./live.ts";

const tools = [
  { name: "pencil", label: "Pencil", key: "p" },
  { name: "red", label: "Red pencil", key: "r" },
  { name: "tone", label: "Shade", key: "s" },
  { name: "eraser", label: "Eraser", key: "e" },
] as const;

type Props = {
  live: LiveBoard;
  shot: Shot;
  number: number;
  others: { site: string; name: string; colour: string; here: Here }[];
  onTurn: (by: number) => void;
  onClose: () => void;
};

/** One shot, big enough to draw on. */
export function Desk({ live, shot, number, others, onTurn, onClose }: Props) {
  const [tool, setTool] = useState<Tool | "eraser">("pencil");
  const [line, setLine] = useState<number[] | null>(null);
  const [rubbed, setRubbed] = useState<Set<string>>(new Set());
  const paper = useRef<HTMLDivElement>(null);
  const told = useRef(0);
  const { board } = live;

  // Say which shot we're on, so others see us here.
  useEffect(() => live.here({ shot: shot.id }), [live, shot.id, live.status]);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
      if (e.key === "Escape") return typing ? (e.target as HTMLElement).blur() : onClose();
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const found = tools.find((t) => t.key === e.key.toLowerCase());
      if (found) setTool(found.name);
      if (e.key === "ArrowLeft") onTurn(-1);
      if (e.key === "ArrowRight") onTurn(1);
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [onClose, onTurn]);

  const spot = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = paper.current!.getBoundingClientRect();
    const fit = (n: number, most: number) => Math.round(Math.max(-50, Math.min(most + 50, n * most)));
    return [fit((e.clientX - box.left) / box.width, wide), fit((e.clientY - box.top) / box.height, high)];
  };

  const rub = (at: [number, number]) => {
    const hit = shot.lines.filter((l) => touches(l, ...at)).map((l) => id(l.site, l.count));
    if (hit.length) setRubbed((old) => new Set([...old, ...hit]));
  };

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || live.full) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    (document.activeElement as HTMLElement | null)?.blur();
    setLine(spot(e));
    if (tool === "eraser") rub(spot(e));
  };

  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    const at = spot(e);
    let points = line;
    if (line) {
      // The browser joins fast movements into one event. Take them apart again.
      const steps = e.nativeEvent.getCoalescedEvents?.() ?? [];
      const all = (steps.length ? steps : [e]).map(spot);
      if (tool === "eraser") all.forEach(rub);
      else setLine((points = [...line, ...all.flat()].slice(0, 4000)));
    }
    if (Date.now() - told.current < 50) return;
    told.current = Date.now();
    const drawing = points && tool !== "eraser" ? { line: { tool, points: thin(points) } } : {};
    live.here({ shot: shot.id, pencil: at, ...drawing });
  };

  const up = (e: PointerEvent, keep: boolean) => {
    if (!e.isPrimary || !line) return;
    if (keep && tool === "eraser") board.rub(shot.id, [...rubbed]);
    else if (keep && tool !== "eraser") board.draw(shot.id, tool, thin(line));
    setLine(null);
    setRubbed(new Set());
    live.here({ shot: shot.id, pencil: spot(e) });
  };

  const lines: { tool: Tool; points: number[] }[] = rubbed.size
    ? shot.lines.filter((l) => !rubbed.has(id(l.site, l.count)))
    : [...shot.lines];
  for (const o of others) if (o.here.line) lines.push(o.here.line);
  if (line && tool !== "eraser") lines.push({ tool, points: line });

  return (
    <section className="desk" aria-label={`Shot ${number}`}>
      <div className="tools" role="toolbar" aria-label="Drawing tools">
        {tools.map((t) => (
          <button
            key={t.name}
            className={`tool ${t.name}`}
            aria-pressed={tool === t.name}
            title={`${t.label} (${t.key.toUpperCase()})`}
            onClick={() => setTool(t.name)}
          >
            <i aria-hidden />
            {t.label}
          </button>
        ))}
        <button onClick={() => board.undo()} disabled={!board.canUndo}>
          Undo
        </button>
        <button onClick={() => board.redo()} disabled={!board.canRedo}>
          Redo
        </button>
        <button className="dark" onClick={onClose}>
          Done
        </button>
      </div>
      <div
        className="frame paper"
        ref={paper}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={(e) => up(e, true)}
        onPointerCancel={(e) => up(e, false)}
      >
        <Frame lines={lines} label={`Drawing of shot ${number}`} />
        {others.map(
          (o) =>
            o.here.pencil && (
              <span
                key={o.site}
                className={o.here.pencil[0] > wide * 0.85 ? "pencil flip" : "pencil"}
                style={{
                  left: `${(o.here.pencil[0] / wide) * 100}%`,
                  top: `${(o.here.pencil[1] / high) * 100}%`,
                  background: o.colour,
                }}
              >
                {o.name}
              </span>
            ),
        )}
      </div>
      <div className="under">
        <button onClick={() => onTurn(-1)} aria-label="Previous shot">
          ←
        </button>
        <b>Shot {number}</b>
        <Caption
          key={shot.id}
          text={shot.caption}
          full={live.full}
          label={`Caption of shot ${number}`}
          onWrite={(text) => board.write(shot.id, text)}
          onFocus={() => live.here({ shot: shot.id, writing: true })}
          onBlur={() => live.here({ shot: shot.id })}
        />
        <button onClick={() => onTurn(1)} aria-label="Next shot">
          →
        </button>
      </div>
    </section>
  );
}
