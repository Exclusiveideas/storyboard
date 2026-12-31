import { useReducer, useState } from "react";
import { Board } from "../../board/board.ts";
import { Caption } from "./Caption.tsx";
import { film } from "./film.ts";
import { Bin, PersonIcon } from "./icons.tsx";
import { Paper } from "./Paper.tsx";
import { of } from "./People.tsx";

const people = [
  { name: "Ada", colour: "#a9d3f5", tool: "pencil" },
  { name: "Tunde", colour: "#ffb8c6", tool: "red" },
] as const;

/** Two boards that already share one shot. */
function begin() {
  const boards = [new Board("ada"), new Board("tunde")] as const;
  const [ada] = boards;
  const shot = ada.add();
  const scene = film[3]!;
  for (const l of scene.lines) ada.draw(shot, l.tool, l.points);
  ada.write(shot, scene.caption);
  join(boards);
  for (const b of boards) b.name(b.site);
  join(boards);
  return { boards, shot };
}

function join([a, b]: readonly [Board, Board]) {
  for (const c of a.missing(b.have)) b.apply(c);
  for (const c of b.missing(a.have)) a.apply(c);
}

/** Two people, one shot, and the cable between them. This is the same merging
 *  code that the real boards use, with nothing staged. */
export function Cable() {
  const [{ boards, shot }] = useState(begin);
  const [cut, setCut] = useState(false);
  const [joined, setJoined] = useState(false);
  const [, again] = useReducer((n: number) => n + 1, 0);
  const [ada, tunde] = boards;

  const change = (make: () => void) => {
    make();
    if (!cut) join(boards);
    setJoined(false);
    again();
  };
  const flip = () => {
    if (cut) {
      setJoined(ada.missing(tunde.have).length > 0 || tunde.missing(ada.have).length > 0);
      join(boards);
    }
    setCut(!cut);
  };

  const saved = ada.list()[0]?.savedFrom;
  const told = () => {
    if (!cut) {
      if (!ada.size) return "It’s down on both sides. Whoever took it down had seen everything on it, so it stays down.";
      if (joined && saved)
        return `${saved === "ada" ? "Ada" : "Tunde"} took the shot down without seeing the other’s work on it. So it came back, and nobody lost anything.`;
      if (joined) return "Joined. Both have the same shot again, with everything that either of them did.";
      return "Draw or write on either side, and it shows on the other. Then cut the cable.";
    }
    const [a, t] = [ada.missing(tunde.have).length > 0, tunde.missing(ada.have).length > 0];
    if (a && t) return "They’ve both made changes that the other can’t see. Join the cable.";
    if (a || t) return `${a ? "Ada" : "Tunde"} has changed the shot, and ${a ? "Tunde" : "Ada"} can’t see it. Now change ${a ? "Tunde" : "Ada"}’s side too, or take the shot down on it.`;
    return "They can’t hear each other now. Change both sides.";
  };

  return (
    <>
      <p className="told" role="status">
        {told()}
      </p>
      <div className="pair">
        {boards.map((board, i) => {
          const who = people[i]!;
          const shown = board.list()[0];
          const seat = (
            <div className="seat" key={who.name}>
              <h3>
                <span className="person" style={of(who.colour)}>
                  <PersonIcon />
                  <span className={cut ? "dot away" : "dot"} />
                </span>
                {who.name}
                <small>{cut ? "Offline, still working" : "Online"}</small>
              </h3>
              {shown ? (
                <div className="card">
                  <Paper
                    shot={shown}
                    tool={who.tool}
                    label={`${who.name}’s copy of the shot`}
                    onDraw={(tool, points) => change(() => board.draw(shot, tool, points))}
                  />
                  <Caption
                    text={shown.caption}
                    full={false}
                    placeholder="What happens?"
                    label={`${who.name}’s copy of the caption`}
                    onWrite={(text) => change(() => board.write(shot, text))}
                    onFocus={() => {}}
                    onBlur={() => {}}
                  />
                  <div className="foot">
                    <button onClick={() => change(() => board.delete(shot))} aria-label={`Take the shot down on ${who.name}’s side`} title="Take this shot down">
                      <Bin />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="gone">
                  <p>{who.name} took this shot down</p>
                  <button className="link" onClick={() => change(() => board.keep(shot))}>
                    Put it back
                  </button>
                </div>
              )}
            </div>
          );
          if (i) return seat;
          return [
            seat,
            <div className={cut ? "line off" : "line"} key="cable">
              <svg viewBox="0 0 150 40" fill="none" stroke="#1c1716" strokeWidth="6" strokeLinecap="round" aria-hidden>
                <g className="half l" style={{ transformOrigin: "0 20px" }}>
                  <path d="M0 20h52" />
                  <path d="M52 9h16v22H52z" fill="#1c1716" />
                  {cut && <path d="M71 14h9M71 26h9" strokeWidth="4" />}
                </g>
                <g className="half r" style={{ transformOrigin: "150px 20px" }}>
                  <path d="M150 20H98" />
                  <path d={cut ? "M98 9H86v22h12z" : "M98 9H72v22h26z"} fill="#1c1716" />
                </g>
              </svg>
              <button className="main" onClick={flip}>
                {cut ? "Join it" : "Cut it"}
              </button>
            </div>,
          ];
        })}
      </div>
    </>
  );
}
