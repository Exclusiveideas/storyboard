import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Board, type Shot } from "../../board/board.ts";
import { limits } from "../../board/limits.ts";
import { Cable } from "./Cable.tsx";
import { film, title } from "./film.ts";
import { Hero } from "./Hero.tsx";
import { Home } from "./Home.tsx";
import { Pause, Play } from "./icons.tsx";
import { Picture, useClock } from "./Player.tsx";
import { hang, start } from "./start.ts";
import { walls } from "./walls.ts";
import { TryDesk, TryWall, type Tried } from "./Try.tsx";

/** The sample film on a wall of your own. It lives in this page only. */
function begin() {
  const board = new Board("you");
  board.retitle(title);
  hang(board, film);
  return board;
}

const facts = [
  ["Who can see my film?", "Anyone you give its link to, and they can change it too. Nobody can find it without the link."],
  ["Do I need an account?", "No, and neither does your crew. You each get a job as a name, such as Best boy, and you can change it. This browser remembers your films. On another device, open the link."],
  ["How do I bring people in?", `Press Invite on your wall and send them the link, or let them scan the code. Up to ${limits.people} people can work at once.`],
  ["Does it work on a phone?", "Yes. Draw with your finger, and turn the phone sideways for a bigger sheet."],
  ["How long is it kept?", "Until 7 days after the last change. Then the wall is cleared for good, so this isn’t the place for your only copy."],
  ["What if I see something bad?", "Press “Report this film” at the foot of that wall. I look at every report, and take down what shouldn’t be here."],
] as const;

export function Front() {
  const [board] = useState(begin);
  const [, again] = useReducer((n: number) => n + 1, 0);
  const [tried, setTried] = useState<Tried[]>([]);
  const [open, setOpen] = useState(() => board.list().at(-1)!.id);
  const [hasFilms] = useState(() => walls().length > 0);
  const desk = useRef<HTMLElement>(null);
  const shots = board.list();

  useEffect(() => {
    board.onChange = (change) => {
      const did = change.t === "set" ? change.key : change.t;
      setTried((old) => [...old, did]);
      again();
    };
  }, [board]);
  const draw = useCallback((shot: string) => {
    setOpen(shot);
    setTried((old) => [...old, "open"]);
    desk.current?.focus({ preventScroll: true });
    desk.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  return (
    <>
      <div className="on-red">
        <header className="top">
          <Home />
          <nav>
            <a href="#try">Try it</a>
            <a href="#facts">Good to know</a>
            {hasFilms && <a href="/films">Your films</a>}
          </nav>
        </header>
        <main>
          <Hero />
        </main>
        <TryWall board={board} shots={shots} tried={tried} onOpen={draw} />
      </div>
      <TryDesk board={board} shots={shots} open={open} onTurn={setOpen} room={desk} />
      <section className="cut">
        <header>
          <h2>Cut the cable. Keep working.</h2>
          <p>
            Trains go into tunnels and wifi drops. Here are two people on one shot, and you get to be both of them. See what
            happens to their work when the line between them goes. On your own wall you can even close the page. Your changes
            wait in the browser until you open it again.
          </p>
        </header>
        <Cable />
      </section>
      <Showing shots={shots} />
      <footer className="end on-red">
        <dl id="facts">
          {facts.map(([question, answer]) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h2>Your turn</h2>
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

/** The film from the wall above, with whatever you did to it. It starts when you
 *  can see it, and goes round. */
function Showing({ shots }: { shots: Shot[] }) {
  const [at, setAt] = useState(0);
  const [into, setInto] = useState(0);
  const [seen, setSeen] = useState(false);
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const ref = useRef<HTMLDivElement>(null);
  const now = Math.min(at, shots.length - 1); // shots can be taken down while it plays
  const shot = shots[now];

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: 0.35 });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  useClock(playing && seen && !!shot, (seconds) => {
    if (!shot) return;
    if (into + seconds < shot.seconds) return setInto(into + seconds);
    setAt((now + 1) % shots.length);
    setInto(0);
  });

  return (
    <section className="play">
      <header>
        <h2>Then watch it</h2>
        <p>
          This is the film from the wall above, with everything you changed on it. Press Watch on your own wall, and you
          find out that a scene is too long before anyone has rented a camera.
        </p>
        <div className="choices">
          <button className="plain" onClick={() => setPlaying(!playing)} disabled={!shot}>
            {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
          </button>
          <button className="plain" onClick={() => start({ title, scenes: shots })} disabled={!shot}>
            Make it yours
          </button>
        </div>
        <small>It opens on a wall of your own, ready to share.</small>
      </header>
      <div className="player" ref={ref}>
        {shot ? (
          <Picture shot={shot} into={playing || into ? into : shot.seconds} label={`Shot ${now + 1} of ${title}`} />
        ) : (
          <p className="nothing">Every shot is down. Pin one up to watch it.</p>
        )}
      </div>
    </section>
  );
}
