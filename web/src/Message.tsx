import type { ReactNode } from "react";
import { Home } from "./Home.tsx";

/** A whole page that says one thing. */
export const Message = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="on-red">
    <header className="top">
      <Home />
    </header>
    <main className="message">
      <h1>{title}</h1>
      {children}
    </main>
  </div>
);
