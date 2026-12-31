import { useState, type CSSProperties } from "react";
import type { Here } from "../../board/message.ts";
import { Hang } from "./Hang.tsx";
import { PersonIcon } from "./icons.tsx";

export type Other = { site: string; name: string; colour: string; here: Here };

export const of = (colour: string) => ({ "--of": colour }) as CSSProperties;

type Props = {
  me: { name: string; colour: string; online: boolean };
  others: Other[];
  /** A shot's number on the wall, or 0 if it's gone. */
  numberOf: (shot: string) => number;
  onRename: (name: string) => void;
  onVisit: (shot: string) => void;
};

/** Everyone here. Rest on someone to see who they are, or on yourself to say. */
export function People({ me, others, numberOf, onRename, onVisit }: Props) {
  return (
    <div className="people" role="group" aria-label="People here">
      <Hang
        hover
        button={(open, press) => (
          <button className="person" style={of(me.colour)} aria-expanded={open} aria-label={`${me.name}, you`} onClick={press}>
            <PersonIcon />
            <span className={me.online ? "dot" : "dot away"} />
          </button>
        )}
      >
        {(close) => <Rename name={me.name} onSave={onRename} onDone={close} />}
      </Hang>
      {others.map((o) => {
        const number = o.here.shot ? numberOf(o.here.shot) : 0;
        const doing = o.here.writing ? "Writing" : "Drawing";
        return (
          <Hang
            key={o.site}
            hover
            button={(open, press) => (
              <button className="person" style={of(o.colour)} aria-expanded={open} aria-label={o.name} onClick={press}>
                <PersonIcon />
                <span className="dot" />
              </button>
            )}
          >
            {(close) => (
              <>
                <h3>{o.name}</h3>
                <p>{number ? `${doing} on shot ${number}` : "Looking at the wall"}</p>
                {number > 0 && (
                  <button
                    className="link"
                    onClick={() => {
                      close();
                      onVisit(o.here.shot!);
                    }}
                  >
                    Go to shot {number}
                  </button>
                )}
              </>
            )}
          </Hang>
        );
      })}
    </div>
  );
}

function Rename({ name, onSave, onDone }: { name: string; onSave: (name: string) => void; onDone: () => void }) {
  const [draft, setDraft] = useState(name);
  const save = () => {
    const to = draft.trim();
    if (to && to !== name) onSave(to);
    else setDraft(name);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
        onDone();
      }}
    >
      <label htmlFor="my-name">Your name</label>
      <input
        id="my-name"
        value={draft}
        maxLength={30}
        autoComplete="off"
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={save}
      />
      <p>The others see it beside your pencil.</p>
    </form>
  );
}
