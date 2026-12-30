import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Shot } from "../../board/board.ts";
import { limits } from "../../board/limits.ts";
import { Caption } from "./Caption.tsx";
import { Desk } from "./Desk.tsx";
import { Frame } from "./Frame.tsx";
import { LiveBoard } from "./live.ts";
import { colours, keepName, myName } from "./people.ts";

const address = (name: string) => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/live/${name}`;

function useLive(name: string) {
  const [live, setLive] = useState<LiveBoard | null>(null);
  useEffect(() => {
    const opened = new LiveBoard(address(name), myName());
    setLive(opened);
    addEventListener("online", opened.hurry);
    document.addEventListener("visibilitychange", opened.hurry);
    return () => {
      removeEventListener("online", opened.hurry);
      document.removeEventListener("visibilitychange", opened.hurry);
      opened.close();
    };
  }, [name]);
  return live;
}

export function BoardPage({ name }: { name: string }) {
  const live = useLive(name);
  return live ? <Open live={live} /> : null;
}

function Open({ live }: { live: LiveBoard }) {
  useSyncExternalStore(live.listen, () => live.version);
  const [openShot, setOpenShot] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { board } = live;
  const shots = board.list();
  const paper = colours(live.people);
  const at = shots.findIndex((s) => s.id === openShot);

  // Give a new board three empty frames, so there's something to draw on.
  const fresh = useRef(location.hash === "#new");
  useEffect(() => {
    if (!fresh.current || live.status !== "online") return;
    fresh.current = false;
    history.replaceState(null, "", location.pathname);
    if (!shots.length) for (let i = 0; i < 3; i++) board.add();
  });

  useEffect(() => {
    document.title = board.title ? `${board.title}, a storyboard` : "Storyboard";
  }, [board.title]);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault(); // the browser's own undo doesn't know about other people
      if (e.shiftKey) live.board.redo();
      else live.board.undo();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [live]);

  const close = useCallback(() => {
    setOpenShot(null);
    live.here({ shot: null });
  }, [live]);

  const turn = useCallback(
    (by: number) =>
      setOpenShot((now) => {
        const all = live.board.list();
        return all[all.findIndex((s) => s.id === now) + by]?.id ?? now;
      }),
    [live],
  );

  const others = live.people
    .filter((site) => site !== board.site)
    .map((site) => ({
      site,
      name: board.nameOf(site),
      colour: paper.get(site)!,
      here: live.doing.get(site) ?? { shot: null },
    }));

  const invite = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      live.notice = `Copy this address: ${location.href}`;
      setCopied(false);
    }
  };

  if (live.status === "full")
    return (
      <main className="front">
        <h1>This board is full</h1>
        <p>{limits.people} people are here already. You’ll join by yourself when someone leaves.</p>
      </main>
    );

  return (
    <>
      <header>
        <a href="/" aria-label="Storyboard, front page">
          <img src="/favicon.svg" alt="" width="36" height="36" />
        </a>
        <Title title={board.title} onChange={(t) => board.retitle(t)} />
        <Status live={live} />
        <ul className="people" aria-label="People here">
          {live.people.map((site) => (
            <li key={site} style={{ background: paper.get(site) }}>
              {site === board.site ? <Me live={live} name={board.nameOf(site)} /> : board.nameOf(site)}
            </li>
          ))}
        </ul>
        <button className="dark" onClick={() => void invite()}>
          {copied ? "Link copied" : "Invite"}
        </button>
      </header>
      {live.notice && (
        <p className="notice" role="alert">
          {live.notice} <button onClick={() => live.dismiss()}>OK</button>
        </p>
      )}
      {live.full && <p className="notice">This board is full. Start a new one to draw more.</p>}
      {at >= 0 ? (
        <Desk
          live={live}
          shot={shots[at]!}
          number={at + 1}
          others={others.filter((o) => o.here.shot === openShot)}
          onTurn={turn}
          onClose={close}
        />
      ) : (
        <main className="sheet">
          {!live.loaded ? (
            <p>{live.status === "opening" ? "Opening the board…" : "The board isn’t answering. Trying again…"}</p>
          ) : (
            <ol>
              {shots.map((shot, i) => (
                <Card
                  key={shot.id}
                  live={live}
                  shot={shot}
                  number={i + 1}
                  last={i === shots.length - 1}
                  others={others.filter((o) => o.here.shot === shot.id)}
                  onOpen={() => setOpenShot(shot.id)}
                />
              ))}
              {shots.length < limits.shots && !live.full && (
                <li className="add">
                  <button onClick={() => board.add()}>Add a shot</button>
                </li>
              )}
            </ol>
          )}
        </main>
      )}
    </>
  );
}

function Card(props: {
  live: LiveBoard;
  shot: Shot;
  number: number;
  last: boolean;
  others: { site: string; name: string; colour: string; here: { writing?: boolean } }[];
  onOpen: () => void;
}) {
  const { live, shot, number, last, others, onOpen } = props;
  const { board } = live;
  return (
    <li>
      <button className="frame" onClick={onOpen} aria-label={`Draw on shot ${number}`}>
        <Frame lines={shot.lines} label="" />
        {!shot.lines.length && <span className="hint">Draw here</span>}
        <span className="here">
          {others.map((o) => (
            <span key={o.site} style={{ background: o.colour }}>
              {o.name} {o.here.writing ? "is writing" : "is here"}
            </span>
          ))}
        </span>
      </button>
      {shot.savedFrom && (
        <div className="saved">
          <p>
            {shot.savedFrom === board.site ? "You" : board.nameOf(shot.savedFrom)} deleted this shot while someone was
            still working on it, so it came back.
          </p>
          <button onClick={() => board.keep(shot.id)}>Keep it</button>
          <button onClick={() => board.delete(shot.id)}>Delete it</button>
        </div>
      )}
      <Caption
        text={shot.caption}
        full={live.full}
        label={`Caption of shot ${number}`}
        onWrite={(text) => board.write(shot.id, text)}
        onFocus={() => live.here({ shot: shot.id, writing: true })}
        onBlur={() => live.here({ shot: null })}
      />
      <div className="row">
        <b>{number}</b>
        <button onClick={() => board.move(shot.id, number - 2)} disabled={number === 1} aria-label="Move earlier">
          ←
        </button>
        <button onClick={() => board.move(shot.id, number)} disabled={last} aria-label="Move later">
          →
        </button>
        <button onClick={() => board.delete(shot.id)}>Delete</button>
      </div>
    </li>
  );
}

/** Text that is saved when you leave the box or press Enter. */
function Field(props: { value: string; label: string; empty: string; most: number; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);
  const save = () => {
    const text = draft?.trim();
    if (!cancelled.current && text !== undefined && text !== props.value) props.onSave(text);
    cancelled.current = false;
    setDraft(null);
  };
  return (
    <input
      value={draft ?? props.value}
      aria-label={props.label}
      placeholder={props.empty}
      maxLength={props.most}
      size={Math.max(4, (draft ?? (props.value || props.empty)).length)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Escape") cancelled.current = true;
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
    />
  );
}

const Title = (p: { title: string; onChange: (title: string) => void }) => (
  <h1>
    <Field value={p.title} label="Film title" empty="Untitled film" most={80} onSave={p.onChange} />
  </h1>
);

const Me = ({ live, name }: { live: LiveBoard; name: string }) => (
  <Field
    value={name}
    label="Your name"
    empty="Your name"
    most={30}
    onSave={(to) => {
      if (!to) return;
      keepName(to);
      live.rename(to);
    }}
  />
);

function Status({ live }: { live: LiveBoard }) {
  const n = live.waiting;
  const text =
    live.status === "online"
      ? n > 0 ? "Saving…" : "Saved"
      : !live.loaded
        ? "Connecting…"
        : n > 0 ? `Offline. ${n} ${n === 1 ? "change" : "changes"} waiting` : "Offline. You can keep working";
  return (
    <p className="status" role="status">
      {text}
    </p>
  );
}
