import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { limits } from "../../board/limits.ts";
import { Desk } from "./Desk.tsx";
import { GoBack } from "./Home.tsx";
import { FirstTime, WallHelp } from "./Help.tsx";
import { Play, Redo, Undo } from "./icons.tsx";
import { held } from "./held.ts";
import { Invite } from "./Invite.tsx";
import { LiveBoard } from "./live.ts";
import { Message } from "./Message.tsx";
import { People } from "./People.tsx";
import { colours, keepName, myName } from "./people.ts";
import { Screen } from "./Player.tsx";
import { Report } from "./Report.tsx";
import { fill } from "./start.ts";
import { Wall } from "./Wall.tsx";
import { forgetWall, picture, rememberWall, walls } from "./walls.ts";
import { count, length } from "./words.ts";

const address = (name: string) => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/live/${name}`;

function useLive(name: string) {
  const [live, setLive] = useState<LiveBoard | null>(null);
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    const opened = new LiveBoard(address(name), myName(), held(name));
    setLive(opened);
    // Unsaved changes wait in the browser. This is for when it has no room for them.
    const leave = (e: BeforeUnloadEvent) => {
      if (opened.atRisk) e.preventDefault();
    };
    // The browser may keep this page after you leave, in case you come back. Hang up,
    // or the others would go on seeing you, and open the board again when you return.
    const hangUp = () => opened.close();
    const back = (e: PageTransitionEvent) => e.persisted && setVisit((n) => n + 1);
    addEventListener("pagehide", hangUp);
    addEventListener("pageshow", back);
    addEventListener("online", opened.hurry);
    document.addEventListener("visibilitychange", opened.hurry);
    addEventListener("beforeunload", leave);
    return () => {
      removeEventListener("pagehide", hangUp);
      removeEventListener("pageshow", back);
      removeEventListener("online", opened.hurry);
      document.removeEventListener("visibilitychange", opened.hurry);
      removeEventListener("beforeunload", leave);
      opened.close();
    };
  }, [name, visit]);
  return live;
}

export function BoardPage({ name }: { name: string }) {
  const live = useLive(name);
  return live ? <Open live={live} name={name} /> : null;
}

function Open({ live, name }: { live: LiveBoard; name: string }) {
  useSyncExternalStore(live.listen, () => live.version);
  const [openShot, setOpenShot] = useState<string | null>(null);
  const [watching, setWatching] = useState(false);
  const [deleted, setDeleted] = useState<{ shot: string; number: number | null } | null>(null);
  const { board } = live;
  const shots = board.list();
  const paper = colours(live.people);
  const myPaper = useRef("#fff"); // stays yours while you're offline
  myPaper.current = paper.get(board.site) ?? myPaper.current;
  const at = shots.findIndex((s) => s.id === openShot);

  const fresh = useRef(location.hash === "#new");
  useEffect(() => {
    if (!fresh.current || live.status !== "online") return;
    fresh.current = false;
    history.replaceState(null, "", location.pathname);
    if (!shots.length) fill(board);
  });

  // So that you can find this film again. There's no list to go back to with only one.
  const [hasMore] = useState(() => walls().some((w) => w.name !== name));
  useEffect(() => {
    if (live.status === "removed") forgetWall(name);
  }, [name, live.status]);
  useEffect(() => {
    if (!live.loaded || !shots.length) return;
    const note = () =>
      rememberWall({
        name,
        title: board.title,
        shots: shots.length,
        seconds: shots.reduce((n, s) => n + s.seconds, 0),
        picture: picture(shots.find((s) => s.lines.length)?.lines ?? []),
      });
    const soon = setTimeout(note, 600); // not on every line someone draws
    addEventListener("pagehide", note);
    return () => {
      clearTimeout(soon);
      removeEventListener("pagehide", note);
    };
  }, [name, live, live.version]);

  useEffect(() => {
    document.title = `${board.title || "Untitled film"} · Storyboard`;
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

  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(null), 7000);
    return () => clearTimeout(timer);
  }, [deleted]);

  // Someone may take a shot down while you have it open.
  const gone = openShot !== null && at < 0;
  useEffect(() => {
    if (!gone) return;
    setDeleted({ shot: openShot!, number: null });
    setOpenShot(null);
    live.here({ shot: null });
  }, [gone, openShot, live]);

  // Back on the wall, the keyboard carries on from where it was.
  const [backTo, setBackTo] = useState<string | null>(null);
  useEffect(() => {
    if (!backTo) return;
    document.querySelector<HTMLElement>(backTo)?.focus();
    setBackTo(null);
  }, [backTo]);

  const close = useCallback(() => {
    setBackTo(`[data-shot="${openShot}"] .open`);
    setOpenShot(null);
    live.here({ shot: null });
  }, [live, openShot]);

  const turn = useCallback(
    (by: number) => {
      const all = live.board.list();
      const now = all.findIndex((s) => s.id === openShot);
      const next = all[now + by]?.id ?? (by > 0 && live.roomForShots ? live.board.add() : openShot);
      setOpenShot(next);
    },
    [live, openShot],
  );
  const stopWatching = useCallback(() => {
    setWatching(false);
    setBackTo(".watch");
  }, []);

  if (live.status === "removed")
    return (
      <Message title="This film was taken down">
        <p>Someone reported it, and it isn’t something I’ll host here. It can’t be opened again.</p>
        <a className="main" href="/">
          Go to the front page
        </a>
      </Message>
    );
  if (live.status === "full")
    return (
      <Message title="No room at the desk">
        <p>{limits.people} people are drawing here already. When someone leaves, you’ll be let in without doing anything.</p>
      </Message>
    );
  if (!live.loaded)
    return live.status === "opening" ? null : (
      <Message title="Can’t reach the wall">
        <p>Check your internet. This page keeps trying, and opens by itself when it gets through.</p>
      </Message>
    );

  const others = live.people
    .filter((site) => site !== board.site)
    .map((site) => ({
      site,
      name: board.nameOf(site),
      colour: paper.get(site)!,
      here: live.doing.get(site) ?? { shot: null },
    }));
  const people = (
    <People
      me={{ name: board.nameOf(board.site), colour: myPaper.current, online: live.status === "online" }}
      others={others}
      numberOf={(shot) => shots.findIndex((s) => s.id === shot) + 1}
      onRename={(to) => {
        keepName(to);
        live.rename(to);
      }}
      onVisit={setOpenShot}
    />
  );

  return (
    <div className="on-red">
      <div inert={at >= 0 || watching}>
        <header className="top">
          {hasMore ? <GoBack to="/films">Films</GoBack> : <GoBack to="/">Home</GoBack>}
          <div className="film">
            <h1>
              <Title title={board.title} onSave={(to) => board.retitle(to)} />
            </h1>
            <p role="status">
              {live.status !== "online"
                ? "Offline"
                : live.waiting > 3
                  ? "Saving…"
                  : `${count(shots.length, "shot")}, ${length(shots.reduce((n, s) => n + s.seconds, 0))}. All saved`}
            </p>
          </div>
          <WallHelp me={board.nameOf(board.site)} />
          {people}
          <div className="tools">
            <button onClick={() => board.undo()} disabled={!board.canUndo} aria-label="Undo" title="Undo your last change (⌘Z or Ctrl Z)">
              <Undo />
            </button>
            <button onClick={() => board.redo()} disabled={!board.canRedo} aria-label="Redo" title="Redo (⇧⌘Z or Ctrl Shift Z)">
              <Redo />
            </button>
          </div>
          <Invite />
          <button className="main watch" onClick={() => setWatching(true)} disabled={!shots.length}>
            <Play /> Watch
          </button>
        </header>
        {live.status !== "online" && (
          <p className="strip" role="alert">
            <strong>You’re offline.</strong>{" "}
            {!live.waiting
              ? "Keep going. Your changes will be saved when you’re back."
              : live.atRisk
                ? `Keep going. ${count(live.waiting, "change")} will be saved when you’re back, so don’t close this page.`
                : `Keep going. ${count(live.waiting, "change")} will be saved when you’re back. If you close this page, open it again in this browser.`}
          </p>
        )}
        {live.notice && (
          <p className="strip" role="alert">
            {live.notice}
            <button className="link" onClick={() => live.dismiss()}>
              OK
            </button>
          </p>
        )}
        {live.full && <p className="strip">This wall is full. You can still move shots and watch the film.</p>}
        {shots.length > 0 && <FirstTime />}
        <main>
          {!shots.length && (
            <p className="strip">
              Nothing is on this wall. If you expected a film here, it may have been cleared: that happens 7 days after the last
              change.
            </p>
          )}
          <Wall
            live={live}
            shots={shots}
            others={others}
            onOpen={setOpenShot}
            onDeleted={(shot, number) => {
              board.delete(shot);
              setDeleted({ shot, number });
            }}
          />
        </main>
        <footer className="skirting">
          <p>Anyone with this page’s link can open the wall and change it. It’s cleared 7 days after the last change.</p>
          <Report board={name} />
        </footer>
        {deleted && !shots.some((s) => s.id === deleted.shot) && (
          <div className="toast" role="status">
            {deleted.number ? `Shot ${deleted.number} is down` : "That shot was taken down"}
            <button
              className="link"
              onClick={() => {
                board.keep(deleted.shot);
                setDeleted(null);
              }}
            >
              Put it back
            </button>
          </div>
        )}
      </div>
      {at >= 0 && <Desk live={live} shots={shots} at={at} others={others} people={people} onTurn={turn} onClose={close} />}
      {watching && <Screen shots={shots} title={board.title} onClose={stopWatching} />}
    </div>
  );
}

/** Saved when you press Enter or leave it. Escape puts the old title back. */
function Title({ title, onSave }: { title: string; onSave: (title: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);
  return (
    <input
      value={draft ?? title}
      aria-label="Name of the film"
      placeholder="Untitled film"
      maxLength={80}
      autoComplete="off"
      size={Math.max(8, (draft ?? (title || "Untitled film")).length)}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Escape") cancelled.current = true;
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
      onBlur={() => {
        if (draft !== null && !cancelled.current && draft.trim() !== title) onSave(draft.trim());
        cancelled.current = false;
        setDraft(null);
      }}
    />
  );
}
