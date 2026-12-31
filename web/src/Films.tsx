import { useEffect, useState } from "react";
import { GoBack } from "./Home.tsx";
import { Cross } from "./icons.tsx";
import { start } from "./start.ts";
import { useFilms, type Film } from "./walls.ts";
import { count, length } from "./words.ts";

const day = 86_400_000;

function fate({ left, unsent }: Film) {
  if (unsent) return "Has changes that aren’t saved yet. Open it to save them.";
  if (left === undefined) return "";
  if (left < day) return "Cleared within a day, unless someone changes it.";
  return `Cleared in ${count(Math.round(left / day), "day")}, unless someone changes it.`;
}

/** Every film this browser has opened, the latest first. */
export function Films() {
  const { films, takeOff, putBack } = useFilms();
  const [off, setOff] = useState<{ film: Film; at: number } | null>(null);
  useEffect(() => {
    document.title = "Your films · Storyboard";
  }, []);
  useEffect(() => {
    if (!off) return;
    const timer = setTimeout(() => setOff(null), 7000);
    return () => clearTimeout(timer);
  }, [off]);

  return (
    <div className="on-red">
      <header className="top">
        <GoBack to="/">Home</GoBack>
      </header>
      <main className="films">
        <header>
          <div>
            <h1>Your films</h1>
            <p>
              {films.length
                ? "Every film you’ve started or opened in this browser. On another device, open a film’s link."
                : "There’s nothing here yet. Films that you start or open in this browser will be waiting for you here."}
            </p>
          </div>
          <button className="main big" onClick={() => start()}>
            Start a storyboard
          </button>
        </header>
        <ul className="wall">
          {films.map((film, at) => {
            const title = film.title || "Untitled film";
            return (
              <li key={film.name} className="card">
                <a className="open" href={`/b/${film.name}`}>
                  <span className="frame">
                    {film.picture ? <img src={film.picture} alt="" /> : <span className="blank">Nothing drawn yet</span>}
                  </span>
                  <strong>{title}</strong>
                </a>
                <p>
                  {film.shots > 0 && `${count(film.shots, "shot")}, ${length(film.seconds)}. `}
                  {fate(film)}
                </p>
                <button onClick={() => (takeOff(film), setOff({ film, at }))} aria-label={`Take ${title} off this list`} title="Take it off this list. The film stays where it is">
                  <Cross />
                </button>
              </li>
            );
          })}
        </ul>
      </main>
      {off && (
        <div className="toast" role="status">
          {off.film.title || "Untitled film"} is off the list
          <button
            className="link"
            onClick={() => {
              putBack(off.film, off.at);
              setOff(null);
            }}
          >
            Put it back
          </button>
        </div>
      )}
    </div>
  );
}
