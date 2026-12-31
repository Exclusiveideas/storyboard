import "@fontsource-variable/sofia-sans";
import "@fontsource-variable/sofia-sans-extra-condensed";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "./style/base.css";
import "./style/board.css";
import "./style/desk.css";
import "./style/screen.css";
import "./style/front.css";
import "./style/films.css";
import "./style/reports.css";
import { createRoot } from "react-dom/client";
import { BoardPage } from "./BoardPage.tsx";
import { Films } from "./Films.tsx";
import { Front } from "./Front.tsx";
import { Message } from "./Message.tsx";
import { Reports } from "./Reports.tsx";

const board = /^\/b\/([a-z0-9]{12,24})$/.exec(location.pathname)?.[1];
const page = board ? (
  <BoardPage name={board} />
) : location.pathname === "/" ? (
  <Front />
) : location.pathname === "/films" ? (
  <Films />
) : location.pathname === "/reports" ? (
  <Reports />
) : (
  <Message title="This shot was cut">
    <p>There’s no page at this address. If someone sent you a link to a film, ask them to copy it again.</p>
    <a className="main" href="/">
      Go to the front page
    </a>
  </Message>
);
createRoot(document.getElementById("root")!).render(page);
