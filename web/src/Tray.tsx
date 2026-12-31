import type { Board, Shot } from "../../board/board.ts";
import type { Tool } from "../../board/change.ts";
import { Back, Next, Redo, Sheets, Tooling, Undo } from "./icons.tsx";

export const tools = [
  { tool: "pencil", name: "Pencil", key: "p", use: "For everything you see." },
  { tool: "red", name: "Red", key: "r", use: "For arrows: what moves, and where the camera goes." },
  { tool: "tone", name: "Shade", key: "s", use: "For the dark parts. It stays under your lines." },
  { tool: "eraser", name: "Eraser", key: "e", use: "Rubs out a whole line at a touch." },
] as const;

type Props = {
  board: Board;
  shots: Shot[];
  at: number;
  /** Is there room for another shot? */
  room: boolean;
  tool: Tool | "eraser";
  through: boolean;
  onTool: (tool: Tool | "eraser") => void;
  onThrough: (through: boolean) => void;
  onTurn: (by: number) => void;
};

/** Everything within reach while you draw. */
export function Tray({ board, shots, at, room, tool, through, onTool, onThrough, onTurn }: Props) {
  const before = shots[at - 1];
  return (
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
          onClick={() => onThrough(!through)}
          title={before ? "See the shot before through the paper (T)" : "The first shot has nothing under it"}
        >
          <Sheets /> Trace
        </button>
      </div>
      <div className="pots" role="toolbar" aria-label="Drawing tools">
        {tools.map((t) => (
          <button
            key={t.tool}
            className="pot"
            aria-pressed={tool === t.tool}
            title={`${t.name} (${t.key.toUpperCase()})`}
            onClick={() => onTool(t.tool)}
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
        {at === shots.length - 1 && room ? (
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
  );
}
