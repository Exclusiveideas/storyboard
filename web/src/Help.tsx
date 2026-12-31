import { useState, type ReactNode } from "react";
import { Hang } from "./Hang.tsx";
import { Help as HelpIcon } from "./icons.tsx";
import { tools } from "./Tray.tsx";

const key = "knows the wall";
const knows = () => {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
};

/** The three things to know, for someone who has never been on a wall. */
export function FirstTime() {
  const [shown, setShown] = useState(() => !knows());
  if (!shown) return null;
  const done = () => {
    setShown(false);
    try {
      localStorage.setItem(key, "yes");
    } catch {
      // Then it shows again next time.
    }
  };
  return (
    <aside className="strip first" aria-label="How a wall works">
      <ol>
        <li>
          <b>Draw.</b> Press a frame to take that shot to the desk.
        </li>
        <li>
          <b>Write.</b> Say what happens in the space under it.
        </li>
        <li>
          <b>Arrange.</b> Drag a shot by its number, and set its seconds.
        </li>
        <li>
          <b>Watch.</b> See your shots play as a film.
        </li>
      </ol>
      <button className="main" onClick={done}>
        Got it
      </button>
    </aside>
  );
}

function Help({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Hang
      className="help"
      button={(open, press) => (
        <button className="ask" aria-expanded={open} aria-label="Help" title="What you can do here" onClick={press}>
          <HelpIcon />
        </button>
      )}
    >
      {() => (
        <>
          <h3>{title}</h3>
          {children}
        </>
      )}
    </Hang>
  );
}

export const WallHelp = ({ me }: { me: string }) => (
  <Help title="On the wall">
    <dl>
      <dt>Draw a shot</dt>
      <dd>Press its frame.</dd>
      <dt>Say what happens</dt>
      <dd>Write under the frame. Others can write there with you.</dd>
      <dt>Change the order</dt>
      <dd>Drag a shot by its number, or choose the number and press the arrow keys.</dd>
      <dt>Set how long it lasts</dt>
      <dd>Use the minus and plus under each shot, from 1 to 20 seconds.</dd>
      <dt>Name the film</dt>
      <dd>Press the title at the top and type.</dd>
      <dt>Say who you are</dt>
      <dd>You’re {me} here. Press your icon to change that.</dd>
      <dt>Take something back</dt>
      <dd>Undo only takes back your own changes, never anyone else’s.</dd>
      <dt>Find this film again</dt>
      <dd>It’s in Your films, in this browser. On another device, open its link.</dd>
      <dt>Lose the internet</dt>
      <dd>Keep working. It’s all put together when you’re back.</dd>
    </dl>
  </Help>
);

export const DeskHelp = () => (
  <Help title="At the desk">
    <dl>
      {tools.map((t) => (
        <div key={t.tool}>
          <dt>
            {t.name} <kbd>{t.key.toUpperCase()}</kbd>
          </dt>
          <dd>{t.use}</dd>
        </div>
      ))}
      <dt>
        Trace <kbd>T</kbd>
      </dt>
      <dd>Shows the shot before through the paper, so you can keep things where they were.</dd>
      <dt>
        Other shots <kbd>←</kbd> <kbd>→</kbd>
      </dt>
      <dd>After the last one, the arrow adds a new shot.</dd>
      <dt>
        Back to the wall <kbd>Esc</kbd>
      </dt>
      <dd>There’s nothing to save first. Every line is saved as you draw it.</dd>
    </dl>
  </Help>
);
