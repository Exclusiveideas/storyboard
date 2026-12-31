import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Shot } from "../../board/board.ts";
import type { Tool } from "../../board/change.ts";
import { Caption } from "./Caption.tsx";
import { Frame } from "./Frame.tsx";
import { Back, Next, Redo, Sheets, Tooling, Undo } from "./icons.tsx";
import type { LiveBoard } from "./live.ts";
import { Paper } from "./Paper.tsx";
import type { Other } from "./People.tsx";
import { ask } from "./words.ts";

const tray = [
  { tool: "pencil", name: "Pencil", key: "p" },
  { tool: "red", name: "Red", key: "r" },
  { tool: "tone", name: "Shade", key: "s" },
  { tool: "eraser", name: "Eraser", key: "e" },
] as const;

type Props = {
  live: LiveBoard;
  shots: Shot[];
  at: number;
  others: Other[];
  people: ReactNode;
  onTurn: (by: number) => void;
  onClose: () => void;
};

/** One shot, with the room dark and the lamp on the paper. */
export function Desk({ live, shots, at, others, people, onTurn, onClose }: Props) {
  const [tool, setTool] = useState<Tool | "eraser">("pencil");
  const [through, setThrough] = useState(false);
  const room = useRef<HTMLElement>(null);
  const { board } = live;
  const shot = shots[at]!;
  const before = shots[at - 1];
  const number = at + 1;

  useEffect(() => live.here({ shot: shot.id }), [live, shot.id]);
  useEffect(() => room.current?.focus(), []);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
      if (e.key === "Escape") return typing ? (e.target as HTMLElement).blur() : onClose();
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const found = tray.find((t) => t.key === key);
      if (found) setTool(found.tool);
      if (key === "t") setThrough((on) => !on);
      if (e.key === "ArrowLeft") onTurn(-1);
      if (e.key === "ArrowRight") onTurn(1);
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [onClose, onTurn]);

  return (
    <section className="desk" aria-label={`Shot ${number}`} ref={room} tabIndex={-1} style={{ outline: 0 }}>
      <div className="bar">
        <button className="plain" onClick={onClose} title="Back to the wall (Esc)">
          <Back /> Wall
        </button>
        <h2>Shot {number}</h2>
        {people}
      </div>
      <div className="bench">
        <div className="lit paper-like">
          <Paper
            shot={shot}
            tool={tool}
            label={`Drawing of shot ${number}`}
            locked={live.full}
            others={others.filter((o) => o.here.shot === shot.id)}
            onDraw={(with_, points) => board.draw(shot.id, with_, points)}
            onRub={(lines) => board.rub(shot.id, lines)}
            onHere={(here) => live.here({ shot: shot.id, ...here })}
          >
            {through && before && (
              <div className="under">
                <Frame lines={before.lines} label={`Shot ${number - 1}, showing through`} />
              </div>
            )}
          </Paper>
          <div className="caption">
            <Caption
              key={shot.id}
              text={shot.caption}
              full={live.full}
              placeholder={ask(at)}
              label={`What happens in shot ${number}`}
              onWrite={(text) => board.write(shot.id, text)}
              onFocus={() => live.here({ shot: shot.id, writing: true })}
              onBlur={() => live.here({ shot: shot.id })}
            />
          </div>
        </div>
        <p className="turn">Turn your phone sideways for a bigger sheet.</p>
      </div>
      <div className="tray">
        <div className="side">
          <button onClick={() => board.undo()} disabled={!board.canUndo} aria-label="Undo" title="Undo your last change (⌘Z or Ctrl Z)">
            <Undo />
          </button>
          <button onClick={() => board.redo()} disabled={!board.canRedo} aria-label="Redo" title="Redo (⇧⌘Z or Ctrl Shift Z)">
            <Redo />
          </button>
          <button
            aria-pressed={through && !!before}
            disabled={!before}
            onClick={() => setThrough(!through)}
            title={before ? "See the shot before through the paper (T)" : "The first shot has nothing under it"}
          >
            <Sheets /> Trace
          </button>
        </div>
        <div className="pots" role="toolbar" aria-label="Drawing tools">
          {tray.map((t) => (
            <button
              key={t.tool}
              className="pot"
              aria-pressed={tool === t.tool}
              title={`${t.name} (${t.key.toUpperCase()})`}
              onClick={() => setTool(t.tool)}
            >
              <Tooling tool={t.tool} />
              <span>{t.name}</span>
            </button>
          ))}
        </div>
        <div className="side right">
          <button onClick={() => onTurn(-1)} disabled={!before} aria-label="Shot before" title="Shot before (←)">
            <Back />
          </button>
          {at === shots.length - 1 && live.roomForShots ? (
            <button onClick={() => onTurn(1)} title="Add a shot after this one (→)">
              New shot <Next />
            </button>
          ) : (
            <button onClick={() => onTurn(1)} disabled={at === shots.length - 1} aria-label="Next shot" title="Next shot (→)">
              <Next />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
