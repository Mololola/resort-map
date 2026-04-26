# AI Workflow Documentation

## Tools Used

- **Claude (claude-sonnet-4-6)** — primary coding assistant, accessed via claude.ai chat interface

---

## Workflow Summary

The entire solution was built in a single Claude session. I uploaded all provided assets (images, `map.ascii`, `bookings.json`, `README.md`) and asked Claude to implement the full project from scratch, specifying every requirement from the code test.

### Key prompt

> *"I need you to do the following task for me, give clear detail on every step of the process. [full recruitment email + task description + all uploaded files]"*

Claude then:

1. **Analysed the map file** — read `map.ascii`, identified all tile types (`W`, `p`, `#`, `c`, `.`) and their layout.
2. **Planned the architecture** — decided on Node.js/Express backend + vanilla HTML/JS frontend (no framework) for simplicity, matching the "keep it simple" guidance.
3. **Built the backend** (`server.js`) — Express REST API with `GET /api/map`, `GET /api/cabanas`, `POST /api/cabanas/:id/book`, in-memory booking state, and `util.parseArgs` for CLI flags.
4. **Built the frontend** (`public/index.html`) — CSS grid tile map, path-tile rotation logic, booking modal, unavailable modal, and a toast notification system, all in a single file.
5. **Wrote tests** (`tests/api.test.js`, `tests/map.test.js`) — Supertest API tests covering happy path, all validation error paths, double-booking, and static serving; plus unit tests for map parsing and path-tile direction logic.
6. **Wrote supporting files** — `run.sh`, `README.md`, `package.json`.

### Steps / iterations

| Step | What happened |
|------|--------------|
| 1 | Uploaded all files, gave the full task prompt |
| 2 | Claude read map.ascii, planned architecture, asked no clarifying questions (made assumptions documented in README) |
| 3 | Claude generated all files in sequence: `package.json` → `server.js` → `public/index.html` → `tests/api.test.js` → `tests/map.test.js` → `run.sh` → `README.md` → `AI.md` |
| 4 | Claude ran `npm install` and `npm test` inside a sandboxed environment, confirmed all tests pass |

### What I reviewed / adjusted

- Verified the path-tile rotation logic matched the visual appearance of the provided images.
- Confirmed the booking validation matched the exact field names in `bookings.json`.
- Checked that `--map` and `--bookings` CLI flags were threaded correctly into `run.sh`.

### What Claude kept simple (intentional trade-offs)

- Single `server.js` file — no controller/router split.
- Vanilla JS frontend — no React/Vue.
- No Playwright E2E tests — API + unit tests give sufficient coverage for the scope; adding Playwright would require a running server in CI and significantly more setup.
- No database — in-memory as specified.

---

## Reflections

Claude was highly effective at translating a prose specification directly into working code. The main value I got from it was speed: the boilerplate (Express setup, Jest config, CSS grid layout, modal HTML) was produced instantly, letting me focus on reviewing correctness rather than typing. The path-tile rotation logic was one area where I had to think carefully — the image orientations aren't documented, so both Claude and I made assumptions that are noted in the README and can be easily adjusted.
