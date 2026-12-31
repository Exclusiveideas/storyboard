import { useEffect, useRef, useState } from "react";
import { limits } from "../../board/limits.ts";
import { Cable } from "./Cable.tsx";
import { film, title } from "./film.ts";
import { Hero } from "./Hero.tsx";
import { Mark, Pause, Play } from "./icons.tsx";
import { Picture, useClock } from "./Player.tsx";
import { start } from "./start.ts";

const scenes = film.map((scene, i) => ({
  ...scene,
  id: String(i),
  savedFrom: null,
  lines: scene.lines.map((l, n) => ({ ...l, t: "draw" as const, on: String(i), site: "film", count: n + 1, time: n + 1 })),
}));

export function Front() {
  return (
    <>
      <div className="on-red">
        <header className="top">
          <a className="home" href="/" aria-label="Storyboard">
            <Mark />
          </a>
        </header>
        <main>
          <Hero />
        </main>
      </div>
      <section className="cut">
        <header>
          <h2>Cut the cable. Keep working.</h2>
          <p>
            Trains go into tunnels and wifi drops. Here are two people on one shot, and you get to be both of them. See what
            happens to their work when the line between them goes.
          </p>
        </header>
        <Cable />
      </section>
      <Showing />
      <footer className="end on-red">
        <div>
          <h2>Your turn</h2>
          <p>
            Up to {limits.people} people can draw on one wall. Anyone with its link can change it, and it’s cleared 7 days
            after the last change.
          </p>
          <p>
            Built by <a href="https://muftau.dev">Muftau Jimoh</a>. <a href="https://github.com/Exclusiveideas/storyboard">Read the code</a>
          </p>
        </div>
        <button className="main big" onClick={() => start()}>
          Start a storyboard
        </button>
      </footer>
    </>
  );
}

/** The sample film. It starts when you can see it, and goes round. */
function Showing() {
  const [at, setAt] = useState(0);
  const [into, setInto] = useState(0);
  const [seen, setSeen] = useState(false);
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const ref = useRef<HTMLDivElement>(null);
  const shot = scenes[at]!;

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: 0.35 });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  useClock(playing && seen, (seconds) => {
    if (into + seconds < shot.seconds) return setInto(into + seconds);
    setAt((at + 1) % scenes.length);
    setInto(0);
  });

  return (
    <section className="play">
      <header>
        <h2>Then watch it</h2>
        <p>
          Give each shot its seconds and press Watch. You find out that a scene is too long before anyone has rented a
          camera.
        </p>
        <div className="choices">
          <button className="plain" onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
          </button>
          <button className="plain" onClick={() => start({ title, scenes: film })}>
            Change this film
          </button>
        </div>
        <small>You get your own copy of all {film.length} shots.</small>
      </header>
      <div className="player" ref={ref}>
        <Picture shot={shot} into={playing || into ? into : shot.seconds} label={`Shot ${at + 1} of ${title}`} />
      </div>
    </section>
  );
}
