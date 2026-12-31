import { useCallback, useEffect, useRef, useState } from "react";
import type { Shot } from "../../board/board.ts";
import { Frame } from "./Frame.tsx";
import { Back, Next, Pause, Play } from "./icons.tsx";
import type { Drawn } from "./ink.ts";
import { count, length } from "./words.ts";

/** The part of a drawing that is done when `share` of its points are down. */
function partly(lines: Drawn[], share: number): Drawn[] {
  if (share >= 1) return lines;
  let left = Math.ceil((lines.reduce((n, l) => n + l.points.length + 20, 0) * share) / 2) * 2;
  const shown: Drawn[] = [];
  for (const l of lines) {
    if (left < 2) break;
    shown.push(left >= l.points.length ? l : { ...l, points: l.points.slice(0, left) });
    left -= l.points.length + 20;
  }
  return shown;
}

/** One moment of the film. Each shot draws itself quickly, then holds. */
export function Picture({ shot, into, label }: { shot: Shot; into: number; label: string }) {
  const quick = Math.min(1.1, shot.seconds * 0.45);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lines = partly(shot.lines, calm ? 1 : into / quick);
  return (
    <div className={shot.lines.length ? "picture" : "picture empty"}>
      {shot.lines.length > 0 && <Frame lines={lines} label={label} />}
      {(shot.caption || !shot.lines.length) && <p className="words">{shot.caption || label}</p>}
    </div>
  );
}

/** Time that runs while `running`. */
export function useClock(running: boolean, tick: (seconds: number) => void) {
  const latest = useRef(tick);
  latest.current = tick;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      latest.current(Math.min(0.1, (now - last) / 1000)); // not a jump after a hidden tab
      last = now;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);
}

/** The whole film, full screen. People can keep drawing while it plays. */
export function Screen({ shots, title, onClose }: { shots: Shot[]; title: string; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [into, setInto] = useState(0);
  const [playing, setPlaying] = useState(true);
  const room = useRef<HTMLElement>(null);
  const over = at >= shots.length;
  const shot = shots[at];

  const go = useCallback((to: number) => {
    setAt(Math.max(0, to));
    setInto(0);
  }, []);
  useClock(playing && !over, (seconds) => {
    if (!shot) return;
    if (into + seconds >= shot.seconds) go(at + 1);
    else setInto(into + seconds);
  });

  useEffect(() => room.current?.focus(), []);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go(Math.min(at, shots.length) - 1);
      if (e.key === "ArrowRight") go(Math.min(at + 1, shots.length));
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [at, go, onClose, shots.length]);

  return (
    <section className="screen" aria-label="The film" ref={room} tabIndex={-1} style={{ outline: 0 }}>
      {shot ? (
        <div className="player">
          <Picture shot={shot} into={into} label={`Shot ${at + 1}`} />
        </div>
      ) : (
        <div className="the-end">
          <h2>The end</h2>
          <p>
            {title || "Untitled film"}, {count(shots.length, "shot")}, {length(shots.reduce((n, s) => n + s.seconds, 0))}
          </p>
          <div className="choices">
            <button className="plain" onClick={() => go(0)}>
              Watch it again
            </button>
            <button className="plain" onClick={onClose}>
              Back to the wall
            </button>
          </div>
        </div>
      )}
      {shot && (
        <div className="reel">
          <button className="plain" onClick={onClose} title="Back to the wall (Esc)">
            <Back /> Wall
          </button>
          <button className="plain" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (space)" : "Play (space)"}>
            {playing ? <Pause /> : <Play />}
          </button>
          <ol>
            {shots.map((s, i) => (
              <li key={s.id} style={{ flexGrow: s.seconds }}>
                <button onClick={() => go(i)} aria-label={`Go to shot ${i + 1}`} aria-current={i === at}>
                  <i style={{ width: `${i < at ? 100 : i > at ? 0 : (into / s.seconds) * 100}%` }} />
                </button>
              </li>
            ))}
          </ol>
          <span className="nth" aria-hidden>
            {at + 1} of {shots.length}
          </span>
          <button className="plain" onClick={() => go(at + 1)} aria-label="Next shot" title="Next shot (→)">
            <Next />
          </button>
        </div>
      )}
    </section>
  );
}
