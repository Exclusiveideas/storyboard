import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Shot } from "../../board/board.ts";
import { Caption } from "./Caption.tsx";
import { Frame } from "./Frame.tsx";
import { Bin, Grip, Minus, PersonIcon, Plus } from "./icons.tsx";
import type { LiveBoard } from "./live.ts";
import { of, type Other } from "./People.tsx";
import { ask } from "./words.ts";

type Held = { shot: string; to: number; x: number; y: number; width: number };
type Props = { live: Pick<LiveBoard, "board" | "full" | "roomForShots" | "here">; shots: Shot[]; others: Other[]; onOpen: (shot: string) => void; onDeleted: (shot: string, number: number) => void };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Every shot of the film, in order. Take one by its number to hang it elsewhere. */
export function Wall({ live, shots, others, onOpen, onDeleted }: Props) {
  const { board } = live;
  const wall = useRef<HTMLOListElement>(null);
  const [held, show] = useState<Held | null>(null);
  const latest = useRef<Held | null>(null); // a quick hand lets go before the page has drawn the last move
  const setHeld = (to: Held | null) => show((latest.current = to));
  const grab = useRef<{ shot: string; dx: number; dy: number; startX: number; startY: number; width: number; slots: DOMRect[] } | null>(null);

  // While you hold a shot, the others make room where it would go.
  let order = shots;
  const lifted = held && shots.find((s) => s.id === held.shot);
  if (held && lifted) {
    order = shots.filter((s) => s !== lifted);
    order.splice(held.to, 0, lifted);
  }

  // Shots slide to their new places, whoever moved them.
  const places = useRef(new Map<string, [number, number]>());
  useLayoutEffect(() => {
    const now = new Map<string, [number, number]>();
    for (const card of wall.current!.querySelectorAll<HTMLElement>(":scope > [data-shot]")) {
      const { offsetLeft: x, offsetTop: y } = card;
      const shot = card.dataset.shot!;
      now.set(shot, [x, y]);
      const old = places.current.get(shot);
      if (old && (old[0] !== x || old[1] !== y) && !still())
        card.animate([{ transform: `translate(${old[0] - x}px, ${old[1] - y}px)` }, { transform: "none" }], { duration: 220, easing: "ease-out" });
    }
    places.current = now;
  });
  const known = useRef(new Set(shots.map((s) => s.id)));
  const arriving = (shot: string) => !known.current.has(shot);
  useLayoutEffect(() => void (known.current = new Set(shots.map((s) => s.id))));

  const down = (e: PointerEvent<HTMLElement>, shot: string) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const card = e.currentTarget.closest("li")!;
    const box = card.getBoundingClientRect();
    const slots = [...wall.current!.querySelectorAll(":scope > [data-shot]")].map((c) => {
      const r = c.getBoundingClientRect();
      return new DOMRect(r.x + scrollX, r.y + scrollY, r.width, r.height);
    });
    grab.current = { shot, dx: e.clientX - box.x, dy: e.clientY - box.y, startX: e.clientX, startY: e.clientY, width: box.width, slots };
  };
  const move = (e: globalThis.PointerEvent) => {
    const g = grab.current;
    if (!g || (!latest.current && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 5)) return;
    if (e.clientY < 70) scrollBy(0, -14);
    if (e.clientY > innerHeight - 70) scrollBy(0, 14);
    const [x, y] = [e.clientX + scrollX, e.clientY + scrollY];
    const over = g.slots.findIndex((s) => x >= s.left - 15 && x <= s.right + 15 && y >= s.top - 15 && y <= s.bottom + 15);
    const to = over >= 0 ? over : (latest.current?.to ?? shots.findIndex((s) => s.id === g.shot));
    setHeld({ shot: g.shot, to, x: e.clientX - g.dx, y: e.clientY - g.dy, width: g.width });
  };
  const drop = (keep: boolean) => {
    const last = latest.current;
    if (keep && last && shots.some((s, i) => s.id === last.shot && i !== last.to)) board.move(last.shot, last.to);
    grab.current = null;
    setHeld(null);
  };
  // The page listens, because the card itself moves about in the list meanwhile.
  const hands = useRef({ move, drop });
  useLayoutEffect(() => void (hands.current = { move, drop }));
  useEffect(() => {
    const on = (e: globalThis.PointerEvent) => hands.current.move(e);
    const up = () => grab.current && hands.current.drop(true);
    const cancel = (e: Event) => {
      if (grab.current && (e.type !== "keydown" || (e as globalThis.KeyboardEvent).key === "Escape")) hands.current.drop(false);
    };
    addEventListener("pointermove", on);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", cancel);
    addEventListener("keydown", cancel);
    return () => {
      removeEventListener("pointermove", on);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", cancel);
      removeEventListener("keydown", cancel);
    };
  }, []);
  const press = (e: KeyboardEvent, shot: string, at: number) => {
    const by = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : 0;
    if (!by || !shots[at + by]) return;
    e.preventDefault();
    board.move(shot, at + by);
  };

  const card = (shot: Shot, at: number) => {
    const number = at + 1;
    const here = others.filter((o) => o.here.shot === shot.id);
    return (
      <>
        {here.length > 0 && (
          <div className="at">
            {here.map((o) => (
              <span key={o.site} className="person small" style={of(o.colour)} role="img" aria-label={`${o.name} is here`} title={o.name}>
                <PersonIcon size={20} />
              </span>
            ))}
          </div>
        )}
        <button className="open" onClick={() => onOpen(shot.id)} aria-label={`Draw shot ${number}`}>
          <span className="frame">
            <Frame lines={shot.lines} label="" />
            {!shot.lines.length && <span className="blank">Draw this shot</span>}
          </span>
        </button>
        {shot.savedFrom && (
          <div className="stuck">
            <p>
              {shot.savedFrom === board.site ? "You" : board.nameOf(shot.savedFrom)} took this down while someone was still
              working on it. Nothing was lost.
            </p>
            <button className="link" onClick={() => board.keep(shot.id)}>
              Keep it
            </button>
            <button className="link" onClick={() => onDeleted(shot.id, number)}>
              Take it down
            </button>
          </div>
        )}
        <Caption
          text={shot.caption}
          full={live.full}
          placeholder={ask(at)}
          label={`What happens in shot ${number}`}
          onWrite={(text) => board.write(shot.id, text)}
          onFocus={() => live.here({ shot: shot.id, writing: true })}
          onBlur={() => live.here({ shot: null })}
        />
        <div className="foot">
          <button
            className="grip"
            title="Drag to move this shot"
            aria-label={`Shot ${number}. Drag it, or press the arrow keys, to move it`}
            onPointerDown={(e) => down(e, shot.id)}
            onKeyDown={(e) => press(e, shot.id, at)}
          >
            <Grip /> {number}
          </button>
          <div className="time" role="group" aria-label={`How long shot ${number} stays on screen`}>
            <button onClick={() => board.setSeconds(shot.id, shot.seconds - 1)} disabled={shot.seconds <= 1} aria-label="One second shorter" title="One second shorter">
              <Minus />
            </button>
            <output>{shot.seconds} s</output>
            <button onClick={() => board.setSeconds(shot.id, shot.seconds + 1)} disabled={shot.seconds >= 20} aria-label="One second longer" title="One second longer">
              <Plus />
            </button>
          </div>
          <button onClick={() => onDeleted(shot.id, number)} aria-label={`Take down shot ${number}`} title="Take this shot down">
            <Bin />
          </button>
        </div>
      </>
    );
  };

  return (
    <ol className="wall" ref={wall}>
      {order.map((shot, i) => (
        <li key={shot.id} data-shot={shot.id} className={`card ${shot === lifted ? "space" : ""} ${arriving(shot.id) ? "arriving" : ""}`}>
          {card(shot, i)}
        </li>
      ))}
      {live.roomForShots && (
        <li>
          <button className="pin" onClick={() => board.add()}>
            {shots.length ? "Pin up another shot" : "Pin up the first shot"}
          </button>
        </li>
      )}
      {held && lifted && (
        <li className="card held" style={{ left: held.x, top: held.y, width: held.width }} aria-hidden inert>
          {card(lifted, held.to)}
        </li>
      )}
    </ol>
  );
}
