'use strict';

/**
 * Unit tests for map parsing and path-tile logic.
 * These run entirely in Node, no HTTP needed.
 */

const fs   = require('fs');
const path = require('path');

/* ── Replicate the path-tile logic from the frontend ── */

const PATH_IMGS = {
  straight: 'arrowStraight.png',
  corner:   'arrowCornerSquare.png',
  split:    'arrowSplit.png',
  crossing: 'arrowCrossing.png',
  end:      'arrowEnd.png',
};

function pathTile(grid, r, c) {
  const isPath = (row, col) =>
    grid[row] && grid[row][col] &&
    grid[row][col].type === '#';

  const n = isPath(r - 1, c);
  const s = isPath(r + 1, c);
  const e = isPath(r, c + 1);
  const w = isPath(r, c - 1);
  const count = [n, s, e, w].filter(Boolean).length;

  if (count >= 4) return { src: PATH_IMGS.crossing, rotation: 0 };

  if (count === 3) {
    if (!s) return { src: PATH_IMGS.split, rotation: 0 };
    if (!n) return { src: PATH_IMGS.split, rotation: 180 };
    if (!e) return { src: PATH_IMGS.split, rotation: 90 };
    if (!w) return { src: PATH_IMGS.split, rotation: 270 };
  }

  if (count === 2) {
    if (n && s) return { src: PATH_IMGS.straight, rotation: 0 };
    if (e && w) return { src: PATH_IMGS.straight, rotation: 90 };
    if (s && e) return { src: PATH_IMGS.corner, rotation: 0 };
    if (s && w) return { src: PATH_IMGS.corner, rotation: 90 };
    if (n && w) return { src: PATH_IMGS.corner, rotation: 180 };
    if (n && e) return { src: PATH_IMGS.corner, rotation: 270 };
  }

  if (count === 1) {
    if (s) return { src: PATH_IMGS.end, rotation: 0 };
    if (n) return { src: PATH_IMGS.end, rotation: 180 };
    if (w) return { src: PATH_IMGS.end, rotation: 90 };
    if (e) return { src: PATH_IMGS.end, rotation: 270 };
  }

  return { src: PATH_IMGS.straight, rotation: 0 };
}

/** Build a tiny grid from a list of type strings. */
function makeGrid(rows) {
  return rows.map((row, r) =>
    row.map((type, c) => ({ type, r, c, id: `${r}-${c}` }))
  );
}

/* ── Tests ── */

describe('pathTile — straight', () => {
  it('vertical path (N and S neighbours)', () => {
    const g = makeGrid([
      ['.', '#', '.'],
      ['.', '#', '.'],
      ['.', '#', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.straight);
    expect(t.rotation).toBe(0);
  });

  it('horizontal path (E and W neighbours)', () => {
    const g = makeGrid([
      ['.', '.', '.'],
      ['#', '#', '#'],
      ['.', '.', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.straight);
    expect(t.rotation).toBe(90);
  });
});

describe('pathTile — corner', () => {
  it('S-E corner', () => {
    const g = makeGrid([
      ['.', '.', '.'],
      ['.', '#', '#'],
      ['.', '#', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.corner);
    expect(t.rotation).toBe(0);
  });

  it('N-W corner', () => {
    const g = makeGrid([
      ['.', '#', '.'],
      ['#', '#', '.'],
      ['.', '.', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.corner);
    expect(t.rotation).toBe(180);
  });
});

describe('pathTile — T-split', () => {
  it('missing S (N E W present)', () => {
    const g = makeGrid([
      ['.', '#', '.'],
      ['#', '#', '#'],
      ['.', '.', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.split);
    expect(t.rotation).toBe(0);
  });

  it('missing N (S E W present)', () => {
    const g = makeGrid([
      ['.', '.', '.'],
      ['#', '#', '#'],
      ['.', '#', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.split);
    expect(t.rotation).toBe(180);
  });
});

describe('pathTile — crossing', () => {
  it('4-way crossing', () => {
    const g = makeGrid([
      ['.', '#', '.'],
      ['#', '#', '#'],
      ['.', '#', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.crossing);
  });
});

describe('pathTile — dead end', () => {
  it('opens south', () => {
    const g = makeGrid([
      ['.', '.', '.'],
      ['.', '#', '.'],
      ['.', '#', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.end);
    expect(t.rotation).toBe(0);
  });

  it('opens north', () => {
    const g = makeGrid([
      ['.', '#', '.'],
      ['.', '#', '.'],
      ['.', '.', '.'],
    ]);
    const t = pathTile(g, 1, 1);
    expect(t.src).toBe(PATH_IMGS.end);
    expect(t.rotation).toBe(180);
  });
});

/* ── Map file parsing ── */

describe('map.ascii parsing', () => {
  const mapPath = path.join(__dirname, '..', 'map.ascii');
  const rawGrid = fs.readFileSync(mapPath, 'utf-8')
    .trimEnd()
    .split('\n')
    .map(l => l.split(''));

  it('file loads without error', () => {
    expect(rawGrid.length).toBeGreaterThan(0);
  });

  it('all rows have the same length', () => {
    const len = rawGrid[0].length;
    rawGrid.forEach(row => expect(row.length).toBe(len));
  });

  it('contains cabana tiles (W)', () => {
    const hasW = rawGrid.some(row => row.includes('W'));
    expect(hasW).toBe(true);
  });

  it('contains pool tiles (p)', () => {
    const hasP = rawGrid.some(row => row.includes('p'));
    expect(hasP).toBe(true);
  });

  it('contains only recognised tile types', () => {
    const valid = new Set(['.', '#', 'W', 'p', 'c']);
    rawGrid.flat().forEach(cell => expect(valid.has(cell)).toBe(true));
  });
});

/* ── bookings.json format ── */

describe('bookings.json format', () => {
  const bookingsPath = path.join(__dirname, '..', 'bookings.json');
  const bookings = JSON.parse(fs.readFileSync(bookingsPath, 'utf-8'));

  it('is an array', () => expect(Array.isArray(bookings)).toBe(true));
  it('has entries', () => expect(bookings.length).toBeGreaterThan(0));
  it('each entry has room and guestName strings', () => {
    bookings.forEach(b => {
      expect(typeof b.room).toBe('string');
      expect(typeof b.guestName).toBe('string');
    });
  });
  it('room numbers are unique', () => {
    const rooms = bookings.map(b => b.room);
    expect(new Set(rooms).size).toBe(rooms.length);
  });
});
