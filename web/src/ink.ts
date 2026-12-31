import type { Tool } from "../../board/change.ts";

// Every frame is 1600 by 900, whatever size it's shown at.
export const wide = 1600;
export const high = 900;

export type Drawn = { tool: Tool; points: number[] };

const looks: Record<Tool, { colour: string; width: number }> = {
  pencil: { colour: "#1c1716", width: 6 },
  red: { colour: "rgb(216 54 26 / 0.85)", width: 7 },
  tone: { colour: "", width: 80 },
};

/** Shade is hatching, as a pencil makes it: slanted lines wherever you rub. */
let hatch: CanvasPattern | null = null;
function hatching(ctx: CanvasRenderingContext2D) {
  if (hatch) return hatch;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const t = tile.getContext("2d")!;
  t.strokeStyle = "rgb(28 23 22 / 0.5)";
  t.lineWidth = 9;
  for (const x of [-64, 0, 64]) {
    t.moveTo(x - 8, 72);
    t.lineTo(x + 72, -8);
  }
  t.stroke();
  hatch = ctx.createPattern(tile, "repeat")!;
  hatch.setTransform(new DOMMatrix().scale(20 / 64));
  return hatch;
}

function stroke(ctx: CanvasRenderingContext2D, { tool, points: p }: Drawn) {
  const { colour, width } = looks[tool];
  ctx.strokeStyle = tool === "tone" ? hatching(ctx) : colour;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(p[0]!, p[1]!);
  if (p.length === 2) ctx.lineTo(p[0]!, p[1]! + 0.1);
  // Round each bend a little. Only near the bend, so straight lines stay straight
  // and a corner stays a corner.
  const near = (fx: number, fy: number, tx: number, ty: number): [number, number] => {
    const share = Math.min(0.5, 22 / (Math.hypot(tx - fx, ty - fy) || 1));
    return [fx + (tx - fx) * share, fy + (ty - fy) * share];
  };
  let i = 2;
  for (; i < p.length - 2; i += 2) {
    const [x, y] = [p[i]!, p[i + 1]!];
    ctx.lineTo(...near(x, y, p[i - 2]!, p[i - 1]!));
    ctx.quadraticCurveTo(x, y, ...near(x, y, p[i + 2]!, p[i + 3]!));
  }
  if (i < p.length) ctx.lineTo(p[i]!, p[i + 1]!);
  ctx.stroke();
}

/** Draw a whole frame. Tone goes under the pencil lines, so it never hides them. */
export function paint(canvas: HTMLCanvasElement, lines: Drawn[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(canvas.width / wide, 0, 0, canvas.height / high, 0, 0);
  for (const l of lines) if (l.tool === "tone") stroke(ctx, l);
  for (const l of lines) if (l.tool !== "tone") stroke(ctx, l);
}

const fromLine = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

/** Does the eraser at x, y touch this line? */
export function touches({ tool, points: p }: Drawn, x: number, y: number) {
  const reach = looks[tool].width / 2 + 14;
  if (p.length === 2) return Math.hypot(x - p[0]!, y - p[1]!) < reach;
  for (let i = 0; i < p.length - 2; i += 2)
    if (fromLine(x, y, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!) < reach) return true;
  return false;
}

/** Leave out points that hardly change the line, so there is less to send and keep. */
export function thin(p: number[]): number[] {
  const last = p.length - 2;
  if (last < 4) return p;
  const keep = new Set([0, last]);
  const parts = [[0, last]];
  for (let part = parts.pop(); part; part = parts.pop()) {
    const [from, to] = part as [number, number];
    let far = 0;
    let most = 1.2;
    for (let i = from + 2; i < to; i += 2) {
      const d = fromLine(p[i]!, p[i + 1]!, p[from]!, p[from + 1]!, p[to]!, p[to + 1]!);
      if (d > most) [most, far] = [d, i];
    }
    if (far) {
      keep.add(far);
      parts.push([from, far], [far, to]);
    }
  }
  return p.filter((_, i) => keep.has(i - (i % 2)));
}
