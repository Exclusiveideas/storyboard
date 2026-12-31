import { useState } from "react";
import { Board } from "../../board/board.ts";
import { film } from "./film.ts";
import type { Drawn } from "./ink.ts";
import { Paper } from "./Paper.tsx";
import { useClock } from "./Player.tsx";
import { start } from "./start.ts";
import { forgetWalls, walls } from "./walls.ts";

const scene = film[0]!;
const speed = 1500; // how far the pencil travels in a second
const lift = 260; // moving to the next line takes as long as drawing this far

const far = (p: number[]) => {
  let sum = 0;
  for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
  return sum;
};

/** The first `length` of a line. */
function part({ tool, points: p }: Drawn, length: number): Drawn {
  const shown = p.slice(0, 2);
  for (let i = 2; i < p.length && length > 0; i += 2) {
    const [x, y] = [p[i - 2]!, p[i - 1]!];
    const step = Math.hypot(p[i]! - x, p[i + 1]! - y) || 1;
    const share = Math.min(1, length / step);
    shown.push(x + (p[i]! - x) * share, y + (p[i + 1]! - y) * share);
    length -= step;
  }
  return { tool, points: shown };
}

type Drawing = { at: number; into: number; typed: number };

/** Someone draws the first shot of a film, and hands you a pencil. */
export function Hero() {
  const [{ board, shot }] = useState(() => {
    const made = new Board("you");
    return { board: made, shot: made.add() };
  });
  const [mine, setMine] = useState(false);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [now, setNow] = useState<Drawing>(() => {
    if (!calm) return { at: 0, into: 0, typed: 0 };
    for (const l of scene.lines) board.draw(shot, l.tool, l.points);
    return { at: scene.lines.length, into: 0, typed: scene.caption.length };
  });
  const line = scene.lines[now.at];

  useClock(now.typed < scene.caption.length, (seconds) => {
    if (!line) return setNow({ ...now, typed: now.typed + seconds * 16 });
    const into = now.into + seconds * speed;
    if (into < far(line.points) + lift) return setNow({ ...now, into });
    board.draw(shot, line.tool, line.points);
    setNow({ ...now, at: now.at + 1, into: 0 });
  });

  const drawing = line && part(line, now.into);
  // Between two lines, the pencil travels to where the next one begins.
  let pencil = (drawing ?? scene.lines.at(-1)!).points.slice(-2) as [number, number];
  const next = scene.lines[now.at + 1];
  if (line && next) {
    const share = Math.max(0, (now.into - far(line.points)) / lift);
    pencil = [pencil[0] + (next.points[0]! - pencil[0]) * share, pencil[1] + (next.points[1]! - pencil[1]) * share];
  }

  const begin = () => {
    if (!mine) return start();
    const lines = board.list()[0]!.lines.map(({ tool, points }) => ({ tool, points }));
    start({ title: "", scenes: [{ ...scene, lines }] });
  };

  return (
    <section className="hero">
      <div>
        <h1>Draw a film together</h1>
        <p>
          A storyboard is a film in pencil, shot by shot, before anyone picks up a camera. Sketch yours here, with your
          whole crew on the same wall at the same moment.
        </p>
        <button className="main big" onClick={begin}>
          {mine ? "Carry on with this shot" : "Start a storyboard"}
        </button>
        <small>Free, with nothing to sign up for.</small>
        <GoBack />
      </div>
      <div>
        <div className="card">
          <div className="lit">
            <Paper
              shot={board.list()[0]!}
              tool="pencil"
              label="A sailing boat leaves a pier while someone runs to catch it. You can draw on this too"
              others={[{ site: "film", name: "Best boy", colour: "#ffe45c", here: { shot, pencil, ...(drawing ? { line: drawing } : {}) } }]}
              onDraw={(tool, points) => {
                board.draw(shot, tool, points);
                setMine(true);
              }}
            />
          </div>
          <p className="typed">{scene.caption.slice(0, Math.floor(now.typed))}</p>
        </div>
        <small className="aside">This paper is real. Draw on it.</small>
      </div>
    </section>
  );
}

/** The walls you had open lately, since there's no account to find them in. */
function GoBack() {
  const [kept, setKept] = useState(walls);
  if (!kept.length) return null;
  return (
    <div className="back">
      <h2>Go back to</h2>
      <ul>
        {kept.map((w) => (
          <li key={w.name}>
            <a href={`/b/${w.name}`}>{w.title || "Untitled film"}</a>
          </li>
        ))}
      </ul>
      <button
        className="link"
        title="Take these links off this browser. The films stay where they are"
        onClick={() => {
          forgetWalls();
          setKept([]);
        }}
      >
        Forget these
      </button>
    </div>
  );
}
