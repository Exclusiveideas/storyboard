# Storyboard

![The wall of a film called The last boat, with five drawn shots](docs/wall.webp)

A storyboard that several people draw and write together, at the same time. If the
internet drops, everyone keeps working, and nothing is lost when it comes back.

## How it works

A board is never sent as a whole. People send small changes, such as "this line on
shot 2", and anyone with the same changes sees the same board, whatever order they
arrived in.

1. A change shows on your own screen at once. The browser holds on to it until the
   server says it's saved.
2. The server checks it, writes it to SQLite, and only then says "saved" and tells
   the others.
3. After a lost connection, the browser asks for what it missed and sends what it
   still holds. The server ignores changes it already has.
4. Closing the page is safe too. The browser keeps unsaved changes for 30 days, and
   sends them the next time that board is opened there. If the board has been cleared
   by then, it says so.

I wrote the merging code myself, in [board/](board), to understand it. In a product I
would start with a library such as [Yjs](https://yjs.dev).

### When two people change the same thing

| They both | What happens |
| --- | --- |
| write in one caption | Both sentences stay whole. Each letter remembers which letter it was typed beside, a method from [The Art of the Fugue](https://arxiv.org/abs/2305.00583). |
| draw in one frame | Both drawings stay. |
| move a shot, or change its length | The later one wins. "Later" is a counter, not a clock, because clocks on phones are often wrong. |
| delete a shot and work on it | The shot comes back with a note. A delete only counts for work that person had seen. |

Undo only undoes your own work.

## How it looks

The site is three rooms, and the light tells you which one you're in.

| Room | Light | What you do there |
| --- | --- | --- |
| The wall | red | hang the shots, order them, and time them |
| The desk | dark, with a lamp on the paper | draw one shot |
| The screen | black | watch the film |

People's words are in Courier, because scripts are typed in it. The tool speaks in Sofia
Sans. Each person gets a colour from the papers that film crews print script revisions on.
Shade is hatching instead of grey, so every drawing still looks like pencil.

The front page teaches the tool by letting you use it. Its wall, desk and screen are the
real ones, sharing one sample film, so a shot you move on the wall moves in the film too.
Every wall has the same help behind the "?" button.

There are no accounts, so the browser keeps a list of the films it has opened, with a
small picture of each, at `/films`. The page asks the server how long each one has left,
and takes the ones that are gone off the list.

## The code

| Folder | What it holds |
| --- | --- |
| `board/` | The merging code. The browser and the server run the same files. |
| `server/` | The live connections, the database file and the reports. |
| `web/` | The pages, in React. |
| `test/` | Random edits, limits, closed pages, and crashes. |

## Run it

You need Node 22.18 or later.

```sh
npm install
npm run dev
```

Open `http://localhost:3000`, start a storyboard, and open its link in a second window.

## Test it

```sh
npm test               # random edits with changes lost, repeated and out of order
npm run crash kill     # 20 people edit while the server is killed again and again
npm run crash update   # 20 people edit while a new version replaces the old one
```

In the crash tests people also close their page with unsaved work, and open it again.
Each test ends by comparing every board, and fails if two differ or a change is missing.

## Put it online

It runs on [my own deploy platform](https://github.com/Exclusiveideas/deploy-platform).
When a change reaches `main` and every test passes, the `deploy` job in
`.github/workflows/ci.yml` tells the platform to build it and put it online.
Any server that runs the `Dockerfile` and passes WebSockets on will do. Boards are kept
in the folder named by `STORAGE_DIR`.

### When someone reports a film

Every wall has a "Report this film" link. To see the reports, set `REPORTS_KEY` to a
password of at least 12 letters or numbers, open `/reports` and type it there. You can look at the
film without joining it, then leave it up or delete it for good. A deleted film's link
never works again. Reported films stay until you decide, for up to 30 days.

A [GitHub action](.github/workflows/reports.yml) asks my site every hour whether a report is
waiting, and opens an issue if so.

Two versions can have the database open at once, so an update doesn't stop anyone's work.
Changes to its tables must still make sense to the version before.
