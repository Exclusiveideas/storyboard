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
  // On a phone, this opens the list of apps and people to send it to.
  const send = "share" in navigator && matchMedia("(pointer: coarse)").matches;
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
          <p>Send them the link. They can draw and write as soon as it opens, up to {limits.people} people at once.</p>
          {send && (
            <button className="main" onClick={() => void navigator.share({ url: link }).catch(() => {})}>
              Send the link
            </button>
          )}
          <button className={send ? "link" : "main"} onClick={() => void copy()}>
            {said}
          </button>
          <div className="code" role="img" aria-label="A code that opens this wall" dangerouslySetInnerHTML={{ __html: renderSVG(link, { border: 0, blackColor: "#1c1716" }) }} />
          <p>Someone beside you can point their phone’s camera at this.</p>
        </>
      )}
    </Hang>
  );
}
