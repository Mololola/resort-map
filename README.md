# Resort Cabana Booking

An interactive web app that lets hotel guests browse a visual resort map and book poolside cabanas in real time.

![Screenshot](screenshot.png)

---

## Quick Start

```bash
# Clone and enter the repo
git clone <repo-url>
cd resort-map

# Install dependencies (npm ≥ 8, Node ≥ 18 required)
npm install

# Start with default files (map.ascii + bookings.json in project root)
./run.sh

# Or with custom paths
./run.sh --map /path/to/map.ascii --bookings /path/to/bookings.json --port 8080
```

Open **http://localhost:3000** in your browser.

---

## Running Tests

```bash
npm test
```

The test suite covers:

| Area | File | What it tests |
|------|------|---------------|
| API behaviour | `tests/api.test.js` | All REST endpoints, booking logic, validation errors, double-booking, static serving |
| Map / tile logic | `tests/map.test.js` | ASCII map parsing, path-tile direction detection, bookings.json format |

---

## Project Structure

```
resort-map/
├── server.js            # Express REST API
├── public/
│   ├── index.html       # Single-page frontend (vanilla JS)
│   └── assets/          # Tile images
├── tests/
│   ├── api.test.js      # Supertest API tests
│   └── map.test.js      # Unit tests (map parsing, tile logic)
├── map.ascii            # Default resort map
├── bookings.json        # Default guest roster
├── run.sh               # Single entrypoint
├── package.json
├── README.md
└── AI.md
```

---

## REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/map` | Full grid with per-cell type and `booked` flag for `W` cells |
| `GET`  | `/api/cabanas` | Array of all cabana positions and booking state |
| `POST` | `/api/cabanas/:id/book` | Book a cabana (body: `{ room, guestName }`) |

### POST `/api/cabanas/:id/book` responses

| Status | Meaning |
|--------|---------|
| 200 | Booking confirmed |
| 400 | Missing `room` or `guestName` |
| 401 | Guest not found in roster |
| 404 | Cabana ID does not exist in map |
| 409 | Cabana already booked |

---

## Map Legend

| Symbol | Tile |
|--------|------|
| `W` | Cabana (clickable — orange = available, grey = booked) |
| `p` | Pool |
| `#` | Path (auto-selects straight/corner/split/crossing/end tile) |
| `c` | Chalet |
| `.` | Empty ground |

---

## Design Decisions & Trade-offs

**Single-file backend (`server.js`):** The logic is small enough that splitting into controllers, routers, and service layers would add ceremony with no benefit. All state is in-memory as required.

**Vanilla JS frontend:** No framework overhead. The map is a CSS grid of `<div>` tiles; cabana clicks open a modal with a one-step booking form. The page is refreshed cell-by-cell via a `refreshCell()` helper rather than re-fetching the whole map, keeping interactions snappy.

**Path tile rotation:** The frontend analyses each `#` cell's N/S/E/W neighbours and picks straight/corner/split/crossing/end images, rotating via CSS `transform: rotate()`. This means the correct tile image is chosen purely from the ASCII layout — no manual annotation needed. Rotation defaults assume: `arrowStraight` is vertical, `arrowCornerSquare` connects south-east, `arrowSplit` has its missing arm at south, and `arrowEnd` opens southward. These can be tuned by adjusting the rotation values in `pathTile()` if the images are oriented differently.

**No persistent storage:** Cabana bookings live in the server process only, as specified. A restart resets all bookings. Adding a JSON file or SQLite persistence would be trivial if needed.

**Auth:** Room number + guest name matching is the only auth mechanism, per the spec.

**CLI parsing:** Node's built-in `util.parseArgs` is used — no extra dependency needed.

---

## Assumptions

- A guest can book multiple cabanas (the spec only prevents booking the same cabana twice).
- The port defaults to 3000 but can be overridden with `--port`.
- Cabana IDs are `"row-col"` strings derived from the zero-based grid coordinates (e.g. `"11-3"`).
