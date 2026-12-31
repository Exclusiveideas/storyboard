import { useState, type Ref } from "react";
import type { Board, Shot } from "../../board/board.ts";
import type { Edit, Tool } from "../../board/change.ts";
import { Caption } from "./Caption.tsx";
import { Frame } from "./Frame.tsx";
import { Redo, Tick, Undo } from "./icons.tsx";
import { Paper } from "./Paper.tsx";
import { tools, Tray } from "./Tray.tsx";
import { Wall } from "./Wall.tsx";
import { ask } from "./words.ts";

type Field = Extract<Edit, { t: "set" }>["key"];
/** Something the visitor did on the sample film. */
export type Tried = Exclude<Edit["t"], "set"> | Field | "open";

const jobs: { what: Tried[]; say: string }[] = [
  { what: ["place"], say: "Drag a shot by its number to move it" },
  { what: ["seconds"], say: "Give one more seconds with the plus" },
  { what: ["type", "cut"], say: "Change the words under one" },
  { what: ["delete"], say: "Take one down, then undo it" },
  { what: ["open"], say: "Press a frame to draw on it" },
];

const mostShots = 8;

type WallProps = { board: Board; shots: Shot[]; tried: Tried[]; onOpen: (shot: string) => void };

/** The sample film on the same wall that everyone gets, with things to try. */
export function TryWall({ board, shots, tried, onOpen }: WallProps) {
  const [all, setAll] = useState(false);
  const done = jobs.filter((j) => j.what.some((w) => tried.includes(w))).length;
  return (
    <section className={all ? "try" : "try some"} id="try">
      <header>
        <h2>Hang the shots in order</h2>
        <div>
          <p>This wall works like yours will. Nothing you do here is saved, so try everything.</p>
          <ul className="jobs">
            {jobs.map(({ what, say }) => {
              const did = what.some((w) => tried.includes(w));
              return (
                <li key={say} className={did ? "did" : ""}>
                  <Tick on={did} /> {say}
                  {did && <span className="unseen">, done</span>}
                </li>
              );
            })}
          </ul>
          <div className="row">
            <button className="plain" onClick={() => board.undo()} disabled={!board.canUndo}>
              <Undo /> Undo
            </button>
            <button className="plain" onClick={() => board.redo()} disabled={!board.canRedo}>
              <Redo /> Redo
            </button>
            <p role="status">{done === jobs.length && "That’s the whole wall. You’re hired."}</p>
          </div>
        </div>
      </header>
      <Wall
        live={{ board, full: false, roomForShots: shots.length < mostShots, here: () => {} }}
        shots={shots}
        others={[]}
        onOpen={onOpen}
        onDeleted={(shot) => board.delete(shot)}
      />
      {shots.length > 2 && (
        <button className="plain more" onClick={() => setAll(true)}>
          Show the whole wall
        </button>
      )}
    </section>
  );
}

type DeskProps = { board: Board; shots: Shot[]; open: string; onTurn: (shot: string) => void; room: Ref<HTMLElement> };

/** The desk, with each tool explained beside it. */
export function TryDesk({ board, shots, open, onTurn, room }: DeskProps) {
  const [tool, setTool] = useState<Tool | "eraser">("pencil");
  const [through, setThrough] = useState(false);
  const at = Math.max(0, shots.findIndex((s) => s.id === open));
  const shot = shots[at];
  const before = shots[at - 1];
  return (
    <section className="try-desk" aria-label="Try the desk" ref={room} tabIndex={-1}>
      <header>
        <h2>Draw each one at the desk</h2>
        <p>Stick people are fine. A storyboard only has to show who is where, and what moves.</p>
        <dl>
          {tools.map((t) => (
            <div key={t.tool} className={t.tool === tool ? "in-hand" : ""}>
              <dt>{t.name}</dt>
              <dd>{t.use}</dd>
            </div>
          ))}
          <div className={through && before ? "in-hand" : ""}>
            <dt>Trace</dt>
            <dd>Shows the shot before through the paper, so things stay where they were.</dd>
          </div>
        </dl>
      </header>
      <div>
        {shot ? (
          <div className="lit paper-like">
            <Paper
              shot={shot}
              tool={tool}
              label={`Drawing of shot ${at + 1}. You can draw on it`}
              onDraw={(with_, points) => board.draw(shot.id, with_, points)}
              onRub={(lines) => board.rub(shot.id, lines)}
            >
              {through && before && (
                <div className="under">
                  <Frame lines={before.lines} label={`Shot ${at}, showing through`} />
                </div>
              )}
              {!shot.lines.length && <p className="blank">Draw here</p>}
            </Paper>
            <div className="caption">
              <Caption
                key={shot.id}
                text={shot.caption}
                full={false}
                placeholder={ask(at)}
                label={`What happens in shot ${at + 1}, at the desk`}
                onWrite={(text) => board.write(shot.id, text)}
                onFocus={() => {}}
                onBlur={() => {}}
              />
            </div>
          </div>
        ) : (
          <p className="nothing">Every shot is down. Pin one up to draw it.</p>
        )}
        <Tray
          board={board}
          shots={shots}
          at={at}
          room={shots.length < mostShots}
          tool={tool}
          through={through}
          onTool={setTool}
          onThrough={setThrough}
          onTurn={(by) => onTurn(shots[at + by]?.id ?? board.add())}
        />
      </div>
    </section>
  );
}
