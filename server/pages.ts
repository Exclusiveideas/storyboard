import { readdirSync, readFileSync, statSync } from "node:fs";
import type { RequestListener } from "node:http";
import { extname, join } from "node:path";
import { gzipSync } from "node:zlib";

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".txt": "text/plain",
};

const safe = {
  "Content-Security-Policy":
    "default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer", // a board's link is its key, so other sites mustn't see it
};

/** The built pages. There are only a few, so they stay in memory. */
export function pages(folder: string): RequestListener {
  const files = new Map<string, { type: string; body: Buffer; small: Buffer | null }>();
  const read = (at: string) => {
    for (const name of readdirSync(join(folder, at))) {
      const path = join(at, name);
      if (statSync(join(folder, path)).isDirectory()) read(path);
      else {
        const body = readFileSync(join(folder, path));
        const type = types[extname(name)] ?? "application/octet-stream";
        files.set(path, { type, body, small: /woff2|webp|png/.test(type) ? null : gzipSync(body) });
      }
    }
  };
  read("/");

  return (req, res) => {
    const path = (req.url ?? "/").split("?")[0]!;
    if (path === "/healthz") return void res.end("ok");
    const page = path === "/" || path === "/films" || path === "/reports" || /^\/b\/[a-z0-9]{12,24}$/.test(path);
    if (req.method !== "GET" && req.method !== "HEAD") return void res.writeHead(405, safe).end();
    // The page itself says that there's nothing at a wrong address.
    const found = page || files.has(path);
    const file = files.get(page || !found ? "/index.html" : path)!;
    const small = file.small && /\bgzip\b/.test(String(req.headers["accept-encoding"]));
    res.writeHead(found ? 200 : 404, {
      "Content-Type": file.type,
      "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      Vary: "Accept-Encoding",
      ...(small ? { "Content-Encoding": "gzip" } : {}),
      ...(path !== "/" && page ? { "X-Robots-Tag": "noindex" } : {}),
      ...safe,
    });
    res.end(req.method === "HEAD" ? undefined : small ? file.small : file.body);
  };
}
