import type { ReactNode } from "react";
import { Mark } from "./icons.tsx";

/** A whole page that says one thing. */
export const Message = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="on-red">
    <header className="top">
      <a className="home" href="/" aria-label="Storyboard, front page">
        <Mark />
      </a>
    </header>
    <main className="message">
      <h1>{title}</h1>
      {children}
    </main>
  </div>
);
