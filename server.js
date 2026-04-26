'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const { parseArgs } = require('util');

// ---------------------------------------------------------------------------
// CLI arguments
// ---------------------------------------------------------------------------
const { values: args } = parseArgs({
  options: {
    map:      { type: 'string', default: 'map.ascii' },
    bookings: { type: 'string', default: 'bookings.json' },
    port:     { type: 'string', default: '3000' },
  },
  strict: false,
});

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------
const mapPath      = path.resolve(args.map);
const bookingsPath = path.resolve(args.bookings);

const rawGrid = fs.readFileSync(mapPath, 'utf-8')
  .trimEnd()
  .split('\n')
  .map(line => line.split(''));

const guests = JSON.parse(fs.readFileSync(bookingsPath, 'utf-8'));

// In-memory cabana bookings: key = "row-col", value = { room, guestName }
const cabanaBookings = {};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Return all cells of a given type with their position. */
function cellsOfType(type) {
  const results = [];
  rawGrid.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell === type) results.push({ r, c });
    })
  );
  return results;
}

/** Serialise the grid into a JSON-friendly structure. */
function buildMapResponse() {
  return rawGrid.map((row, r) =>
    row.map((cell, c) => {
      const id = `${r}-${c}`;
      const base = { type: cell, r, c, id };
      if (cell === 'W') base.booked = Boolean(cabanaBookings[id]);
      return base;
    })
  );
}

// ---------------------------------------------------------------------------
// Express app (exported so tests can import without starting the server)
// ---------------------------------------------------------------------------
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// GET /api/map  — full grid with current cabana availability
app.get('/api/map', (_req, res) => {
  res.json({ grid: buildMapResponse() });
});

// GET /api/cabanas  — list of all cabana cells with booking state
app.get('/api/cabanas', (_req, res) => {
  const cabanas = cellsOfType('W').map(({ r, c }) => {
    const id = `${r}-${c}`;
    return { id, r, c, booked: Boolean(cabanaBookings[id]), booking: cabanaBookings[id] ?? null };
  });
  res.json({ cabanas });
});

// POST /api/cabanas/:id/book  — book a cabana
app.post('/api/cabanas/:id/book', (req, res) => {
  const { id } = req.params;
  const { room, guestName } = req.body ?? {};

  // Parse id
  const [rStr, cStr] = id.split('-');
  const r = Number(rStr);
  const c = Number(cStr);

  // Validate cabana exists in grid
  if (!rawGrid[r] || rawGrid[r][c] !== 'W') {
    return res.status(404).json({ error: 'Cabana not found.' });
  }

  // Already booked?
  if (cabanaBookings[id]) {
    return res.status(409).json({ error: 'This cabana is already booked.' });
  }

  // Validate required fields
  if (!room || !guestName) {
    return res.status(400).json({ error: 'Room number and guest name are required.' });
  }

  // Validate guest against bookings file
  const guest = guests.find(g => g.room === room && g.guestName === guestName);
  if (!guest) {
    return res.status(401).json({ error: 'Room number and guest name do not match our records.' });
  }

  cabanaBookings[id] = { room, guestName };
  res.json({
    success: true,
    cabana: { id, r, c, booked: true, booking: cabanaBookings[id] },
  });
});

module.exports = { app, cabanaBookings };

// Start server only when run directly (not required by tests)
if (require.main === module) {
  const port = parseInt(args.port, 10);
  app.listen(port, () =>
    console.log(`🏖  Resort Map running → http://localhost:${port}`)
  );
}
