import { useState } from "react";
import { renderSVG } from "uqr";
import { limits } from "../../board/limits.ts";
import { Hang } from "./Hang.tsx";

export function Invite() {
  const [said, setSaid] = useState("Copy the link");
  const link = location.origin + location.pathname;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setSaid("Copied. Now send it");
    } catch {
      setSaid("Copy it from the address bar");
    }
    setTimeout(() => setSaid("Copy the link"), 2500);
  };
  return (
    <Hang
      className="invite"
      button={(open, press) => (
        <button className="plain" aria-expanded={open} onClick={press}>
          Invite
        </button>
      )}
    >
      {() => (
        <>
          <h3>Bring the crew in</h3>
          <p>Anyone with the link can draw here, up to {limits.people} people at once.</p>
          <div className="code" role="img" aria-label="A code that opens this board" dangerouslySetInnerHTML={{ __html: renderSVG(link, { border: 0, blackColor: "#1c1716" }) }} />
          <p>Or point a phone’s camera at this.</p>
          <button className="main" onClick={() => void copy()}>
            {said}
          </button>
        </>
      )}
    </Hang>
  );
}
