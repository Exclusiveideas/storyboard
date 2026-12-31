import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Shot } from "../../board/board.ts";
import type { Tool } from "../../board/change.ts";
import { Caption } from "./Caption.tsx";
import { Frame } from "./Frame.tsx";
import { DeskHelp } from "./Help.tsx";
import { Back } from "./icons.tsx";
import type { LiveBoard } from "./live.ts";
import { Paper } from "./Paper.tsx";
import type { Other } from "./People.tsx";
import { tools, Tray } from "./Tray.tsx";
import { ask } from "./words.ts";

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
      const found = tools.find((t) => t.key === key);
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
        {live.status !== "online" && <p role="status">Offline. Keep drawing.</p>}
        <DeskHelp />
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
            {!shot.lines.length && <p className="blank">Draw here</p>}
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
      <Tray
        board={board}
        shots={shots}
        at={at}
        room={live.roomForShots}
        tool={tool}
        through={through}
        onTool={setTool}
        onThrough={setThrough}
        onTurn={onTurn}
      />
    </section>
  );
}
