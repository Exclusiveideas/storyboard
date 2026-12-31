import { useRef, useState } from "react";
import { mostWords, reasons, type Reason, type Report as Sent } from "../../board/report.ts";

type State = "asking" | "sending" | "sent" | "failed" | "enough";

/** A quiet way to say that a board shouldn't be here. */
export function Report({ board }: { board: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [why, setWhy] = useState<Reason | null>(null);
  const [words, setWords] = useState("");
  const [state, setState] = useState<State>("asking");

  const send = async () => {
    if (!why) return;
    setState("sending");
    try {
      const report: Sent = { board, why, words: words.trim().toWellFormed() };
      const { ok, status } = await fetch("/api/report", { method: "POST", body: JSON.stringify(report) });
      setState(ok ? "sent" : status === 429 ? "enough" : "failed");
    } catch {
      setState("failed");
    }
  };
  const open = () => {
    if (state !== "sending") setState("asking");
    setWhy(null);
    setWords("");
    box.current!.showModal();
  };
  const close = () => box.current!.close();

  return (
    <>
      <button className="link" onClick={open}>
        Report this film
      </button>
      <dialog ref={box} className="report paper-like" aria-labelledby="report-title" onKeyDown={(e) => e.stopPropagation()} onClick={(e) => e.target === box.current && close()}>
        {state === "sent" ? (
          <div className="inside" role="status">
            <h2 id="report-title">Thank you</h2>
            <p>I’ll look at this film myself, and take it down if it doesn’t belong here. The people on it won’t learn who sent this.</p>
            <button className="main" onClick={close} autoFocus>
              Back to the wall
            </button>
          </div>
        ) : (
          <form
            className="inside"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <h2 id="report-title">Report this film</h2>
            <fieldset>
              <legend>What’s wrong with it?</legend>
              {(Object.keys(reasons) as Reason[]).map((r) => (
                <label key={r}>
                  <input type="radio" name="why" required checked={why === r} onChange={() => setWhy(r)} /> {reasons[r]}
                </label>
              ))}
            </fieldset>
            <label className="more">
              Anything I should know? You can leave this empty.
              <textarea value={words} maxLength={mostWords} rows={3} placeholder="Shot 4, for example" onChange={(e) => setWords(e.target.value)} />
            </label>
            {state === "failed" && <p role="alert">That didn’t get through. Check your internet and send it again.</p>}
            {state === "enough" && <p role="alert">You’ve sent a few reports already. Please try again in an hour.</p>}
            <div className="row">
              <button className="main" disabled={state === "sending"}>
                {state === "sending" ? "Sending…" : "Send the report"}
              </button>
              <button type="button" className="link" onClick={close}>
                Never mind
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
