import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Board } from "../../board/board.ts";
import type { Change } from "../../board/change.ts";
import { reasons, type Reported } from "../../board/report.ts";
import { Frame } from "./Frame.tsx";
import { Mark } from "./icons.tsx";
import { count } from "./words.ts";

// The key only lasts as long as this tab.
const kept = () => sessionStorage.getItem("key") ?? "";

const ask = (key: string, path = "", act?: "keep" | "remove") =>
  fetch(`/api/reports${path}`, {
    headers: { Authorization: `Bearer ${key}` },
    ...(act && { method: "POST", body: JSON.stringify({ act }) }),
  });

const troubles: Record<number, string> = {
  401: "That isn’t the key.",
  429: "Too many wrong keys. Try again in an hour.",
  503: "No key has been set. Add a setting called REPORTS_KEY, with at least 12 letters or numbers, to this project on the deploy platform.",
};

/** For whoever runs this site: what people reported, and what to do about it. */
export function Reports() {
  const [key, setKey] = useState(kept);
  const [all, setAll] = useState<Reported[] | null>(null);
  const [trouble, setTrouble] = useState("");

  const load = useCallback(async (with_: string) => {
    try {
      const answer = await ask(with_);
      if (!answer.ok) {
        sessionStorage.removeItem("key");
        setAll(null);
        return setTrouble(troubles[answer.status] ?? "Something went wrong. Try again.");
      }
      sessionStorage.setItem("key", with_);
      setTrouble("");
      setAll((await answer.json()) as Reported[]);
    } catch {
      setTrouble("Can’t reach the server. Check your internet.");
    }
  }, []);
  useEffect(() => {
    document.title = "Reports · Storyboard";
    if (kept()) void load(kept());
  }, [load]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void load(key);
  };

  return (
    <div className="on-red">
      <header className="top">
        <a className="home" href="/" aria-label="Storyboard, front page">
          <Mark />
        </a>
      </header>
      <main className="reports">
        <h1>Reports</h1>
        {trouble && (
          <p className="strip" role="alert">
            {trouble}
          </p>
        )}
        {!all ? (
          <form onSubmit={submit}>
            <label>
              Your key
              <input type="password" value={key} autoComplete="current-password" onChange={(e) => setKey(e.target.value)} />
            </label>
            <button className="main">Open</button>
          </form>
        ) : all.length ? (
          all.map((r) => <One key={r.board} reported={r} secret={key} onDone={() => void load(key)} />)
        ) : (
          <p>Nothing to look at.</p>
        )}
      </main>
    </div>
  );
}

function One({ reported: { board, reports }, secret, onDone }: { reported: Reported; secret: string; onDone: () => void }) {
  const [film, setFilm] = useState<Board | null>(null);
  const [sure, setSure] = useState(false);
  const [trouble, setTrouble] = useState(false);

  const look = async () => {
    try {
      const answer = await ask(secret, `/${board}`);
      if (!answer.ok) return setTrouble(true);
      const seen = new Board("owner");
      for (const c of (await answer.json()) as Change[]) seen.apply(c);
      setFilm(seen);
    } catch {
      setTrouble(true);
    }
  };
  const act = async (what: "keep" | "remove") => {
    try {
      if ((await ask(secret, `/${board}`, what)).ok) return onDone();
    } catch {
      // Said below.
    }
    setTrouble(true);
  };

  return (
    <article className="paper-like">
      <h2>{count(reports.length, "report")}</h2>
      <ul>
        {reports.map((r, i) => (
          <li key={i}>
            <strong>{reasons[r.why]}</strong> <time>{new Date(r.at).toLocaleString()}</time>
            {r.words && <p>{r.words}</p>}
          </li>
        ))}
      </ul>
      {film && (
        <>
          <h3>{film.title || "Untitled film"}</h3>
          <ol className="seen">
            {film.list().map((s, i) => (
              <li key={s.id}>
                <span className="frame">
                  <Frame lines={s.lines} label={`Shot ${i + 1}`} />
                </span>
                <p>{s.caption}</p>
              </li>
            ))}
          </ol>
        </>
      )}
      {trouble && <p role="alert">That didn’t work. Try again.</p>}
      <div className="row">
        {!film && (
          <button className="main" onClick={() => void look()}>
            Look at the film
          </button>
        )}
        <button className="link" onClick={() => void act("keep")}>
          Leave it up
        </button>
        {sure ? (
          <button className="main danger" onClick={() => void act("remove")}>
            Delete it for good
          </button>
        ) : (
          <button className="link" onClick={() => setSure(true)}>
            Take it down
          </button>
        )}
      </div>
    </article>
  );
}
