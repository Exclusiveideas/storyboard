import "@fontsource-variable/familjen-grotesk";
import "@fontsource/courier-prime/400.css";
import { createRoot } from "react-dom/client";
import { BoardPage } from "./BoardPage.tsx";
import { Front } from "./Front.tsx";
import "./style.css";

const board = /^\/b\/([a-z0-9]{12,24})$/.exec(location.pathname)?.[1];
createRoot(document.getElementById("root")!).render(board ? <BoardPage name={board} /> : <Front />);
