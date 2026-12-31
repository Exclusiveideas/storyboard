import type { Tool } from "../../board/change.ts";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const icon = (size: number, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...stroke}>
    {children}
  </svg>
);

/** A frame with a line in it. */
export const Mark = () => (
  <svg width="54" height="34" viewBox="0 0 54 34" aria-hidden>
    <path fill="#fff" d="M0 0h54v34H0z" />
    <path {...stroke} stroke="#1c1716" strokeWidth="4" d="M7 24C14 6 21 5 25 15s10 9 22-7" />
  </svg>
);

export const PersonIcon = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <circle cx="12" cy="7.6" r="4.4" />
    <path d="M3.4 21.4c0-5 3.8-7.6 8.6-7.6s8.6 2.6 8.6 7.6z" />
  </svg>
);

export const Play = () => (
  <svg width="17" height="18" viewBox="0 0 17 18" fill="currentColor" aria-hidden>
    <path d="M1 0v18l16-9z" />
  </svg>
);
export const Pause = () => (
  <svg width="17" height="18" viewBox="0 0 17 18" fill="currentColor" aria-hidden>
    <path d="M1 0h5v18H1zM11 0h5v18h-5z" />
  </svg>
);
export const Grip = () => (
  <svg width="10" height="20" viewBox="0 0 10 20" fill="currentColor" aria-hidden>
    {[3, 10, 17].map((y) => (
      <g key={y}>
        <circle cx="2" cy={y} r="1.8" />
        <circle cx="8" cy={y} r="1.8" />
      </g>
    ))}
  </svg>
);
export const Minus = () => icon(18, <path d="M5 12h14" />);
export const Plus = () => icon(18, <path d="M5 12h14M12 5v14" />);
export const Bin = () => icon(21, <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />);
export const Cross = () => icon(20, <path d="M6 6l12 12M18 6 6 18" />);
export const Back = () => icon(22, <path d="M19 12H5M11 6l-6 6 6 6" />);
export const Next = () => icon(22, <path d="M5 12h14M13 6l6 6-6 6" />);
export const Undo = () => icon(22, <path d="M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3" />);
export const Redo = () => icon(22, <path d="m16 5 4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h3" />);
/** Two sheets of paper, one seen through the other. */
export const Sheets = () => icon(22, <path d="M3 4h13v9H3zM8 13v6h13v-9h-5" />);

/** A box on a list, ticked by hand. */
export const Tick = ({ on }: { on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden {...stroke}>
    <path d="M4 6h17v16H4z" />
    {on && <path strokeWidth="3.6" d="m8 13 5 5L24 3" />}
  </svg>
);
export const Help = () => icon(28, <path d="M12 2.500a9.500 9.500 0 1 1 0 19 9.500 9.500 0 0 1 0-19M9.400 9.600a2.700 2.700 0 1 1 3.900 2.400c-.9.5-1.300 1-1.300 1.900M12 17v.1" />);

/** The things in the tray, standing with their tips up. */
export function Tooling({ tool }: { tool: Tool | "eraser" }) {
  const body = { pencil: "#4a4340", red: "#cc2e12", tone: "#b9b4b1", eraser: "#ffb8c6" }[tool];
  return (
    <svg width="30" height="104" viewBox="0 0 30 104" aria-hidden>
      {tool === "eraser" ? (
        <>
          <path fill={body} d="M3 14c0-7 24-7 24 0v90H3z" />
          <path fill="#2f6fb5" d="M3 40h24v64H3z" />
          <path fill="#fff" d="M3 40h24v6H3z" />
        </>
      ) : tool === "tone" ? (
        <>
          <path fill="#8b8582" d="M9 12 21 3v20H9z" />
          <path fill="#1c1716" d="M7 22h16l3 12H4z" />
          <path fill={body} d="M4 34h22v70H4z" />
          <path fill="#fff" d="M4 46h22v5H4z" />
        </>
      ) : (
        <>
          <path fill="#f0d3a8" d="M15 2 26 34H4z" />
          <path fill={tool === "red" ? body : "#1c1716"} d="m15 2 4 12h-8z" />
          <path fill={body} d="M4 34q3.700-5 7.300 0 3.700-5 7.400 0 3.600-5 7.300 0v70H4z" />
          <path fill="#fff" opacity="0.22" d="M11.300 33h7.400v71h-7.400z" />
        </>
      )}
    </svg>
  );
}

/** Someone else's pencil on the paper, in their colour. Its tip is bottom left. */
export const OtherPencil = ({ colour }: { colour: string }) => (
  <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden stroke="#1c1716" strokeWidth="1.5" strokeLinejoin="round">
    <path fill="#f0d3a8" d="m3 41 4-13 9 9z" />
    <path fill={colour} d="M7 28 31 4l9 9-24 24z" />
    <path fill="#1c1716" d="m3 41 1.600-5 3.400 3.400z" />
  </svg>
);

/** The mouse pointer while drawing: what you hold, with its tip on the paper. */
export function pointer(tool: Tool | "eraser") {
  const svg =
    tool === "eraser"
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><circle cx="14" cy="14" r="11" fill="#ffb8c6" fill-opacity=".6" stroke="#1c1716" stroke-width="2"/></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" stroke="#1c1716" stroke-width="1.500" stroke-linejoin="round"><path fill="#f0d3a8" d="m2 30 3-10 7 7z"/><path fill="${tool === "red" ? "#cc2e12" : tool === "tone" ? "#b9b4b1" : "#4a4340"}" d="M5 20 23 2l7 7-18 18z"/><path fill="${tool === "red" ? "#cc2e12" : "#1c1716"}" d="m2 30 1.200-4 2.800 2.800z"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${tool === "eraser" ? "14 14" : "2 30"}, crosshair`;
}
