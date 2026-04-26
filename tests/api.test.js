'use strict';

/**
 * API tests — covers booking logic, REST behaviour, and validation.
 * Run with: npm test
 *
 * Note: Each test file requires a fresh server module. We use
 * jest.resetModules() between suites to get clean in-memory state.
 */

const path = require('path');
const supertest = require('supertest');

// Point CLI defaults at the project fixtures before loading server
const MAP_PATH      = path.join(__dirname, '..', 'map.ascii');
const BOOKINGS_PATH = path.join(__dirname, '..', 'bookings.json');

// Patch process.argv so server.js picks up our test files
beforeAll(() => {
  process.argv = ['node', 'server.js',
    '--map', MAP_PATH,
    '--bookings', BOOKINGS_PATH,
  ];
});

// Reload server fresh for each test file run (clean in-memory state)
let app;
let cabanaBookings;

beforeEach(() => {
  jest.resetModules();
  ({ app, cabanaBookings } = require('../server'));
  // Clear any bookings left by a previous test
  Object.keys(cabanaBookings).forEach(k => delete cabanaBookings[k]);
});

const req = () => supertest(app);

/* ------------------------------------------------------------------ */
/* GET /api/map                                                         */
/* ------------------------------------------------------------------ */
describe('GET /api/map', () => {
  it('returns a 2-D grid array', async () => {
    const res = await req().get('/api/map');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.grid)).toBe(true);
    expect(Array.isArray(res.body.grid[0])).toBe(true);
  });

  it('each cell has type, r, c, and id fields', async () => {
    const res = await req().get('/api/map');
    const cell = res.body.grid[0][0];
    expect(cell).toMatchObject({ type: expect.any(String), r: 0, c: 0, id: '0-0' });
  });

  it('cabana cells include a "booked" boolean', async () => {
    const res = await req().get('/api/map');
    const cabana = res.body.grid.flat().find(c => c.type === 'W');
    expect(cabana).toBeDefined();
    expect(typeof cabana.booked).toBe('boolean');
  });

  it('cabana starts as not booked', async () => {
    const res = await req().get('/api/map');
    const cabana = res.body.grid.flat().find(c => c.type === 'W');
    expect(cabana.booked).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* GET /api/cabanas                                                     */
/* ------------------------------------------------------------------ */
describe('GET /api/cabanas', () => {
  it('returns an array of cabana objects', async () => {
    const res = await req().get('/api/cabanas');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.cabanas)).toBe(true);
  });

  it('every cabana has id, r, c, booked fields', async () => {
    const res = await req().get('/api/cabanas');
    res.body.cabanas.forEach(c => {
      expect(c).toMatchObject({ id: expect.any(String), r: expect.any(Number), c: expect.any(Number), booked: false });
    });
  });

  it('cabana count matches W tiles in the map', async () => {
    const mapRes  = await req().get('/api/map');
    const wCount  = mapRes.body.grid.flat().filter(c => c.type === 'W').length;
    const cabRes  = await req().get('/api/cabanas');
    expect(cabRes.body.cabanas.length).toBe(wCount);
  });
});

/* ------------------------------------------------------------------ */
/* POST /api/cabanas/:id/book — happy path                             */
/* ------------------------------------------------------------------ */
describe('POST /api/cabanas/:id/book — success', () => {
  it('books an available cabana with valid guest details', async () => {
    const mapRes  = await req().get('/api/map');
    const cabana  = mapRes.body.grid.flat().find(c => c.type === 'W');

    const res = await req()
      .post(`/api/cabanas/${cabana.id}/book`)
      .send({ room: '101', guestName: 'Alice Smith' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.cabana.booked).toBe(true);
    expect(res.body.cabana.id).toBe(cabana.id);
  });

  it('map reflects booked state after booking', async () => {
    const mapRes = await req().get('/api/map');
    const cabana = mapRes.body.grid.flat().find(c => c.type === 'W');

    await req()
      .post(`/api/cabanas/${cabana.id}/book`)
      .send({ room: '101', guestName: 'Alice Smith' });

    const updated = await req().get('/api/map');
    const cell    = updated.body.grid.flat().find(c => c.id === cabana.id);
    expect(cell.booked).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* POST /api/cabanas/:id/book — validation errors                      */
/* ------------------------------------------------------------------ */
describe('POST /api/cabanas/:id/book — validation', () => {
  let cabanaId;
  beforeEach(async () => {
    const res = await req().get('/api/map');
    cabanaId  = res.body.grid.flat().find(c => c.type === 'W').id;
  });

  it('returns 401 for wrong guest name', async () => {
    const res = await req()
      .post(`/api/cabanas/${cabanaId}/book`)
      .send({ room: '101', guestName: 'Wrong Name' });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/do not match/i);
  });

  it('returns 401 for wrong room', async () => {
    const res = await req()
      .post(`/api/cabanas/${cabanaId}/book`)
      .send({ room: '999', guestName: 'Alice Smith' });
    expect(res.status).toBe(401);
  });

  it('returns 400 when room is missing', async () => {
    const res = await req()
      .post(`/api/cabanas/${cabanaId}/book`)
      .send({ guestName: 'Alice Smith' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('returns 400 when guestName is missing', async () => {
    const res = await req()
      .post(`/api/cabanas/${cabanaId}/book`)
      .send({ room: '101' });
    expect(res.status).toBe(400);
  });

  it('returns 404 for a non-existent cabana id', async () => {
    const res = await req()
      .post('/api/cabanas/99-99/book')
      .send({ room: '101', guestName: 'Alice Smith' });
    expect(res.status).toBe(404);
  });

  it('returns 404 when id points to a non-W cell', async () => {
    // Cell 0-0 is a '.' in the sample map
    const res = await req()
      .post('/api/cabanas/0-0/book')
      .send({ room: '101', guestName: 'Alice Smith' });
    expect(res.status).toBe(404);
  });
});

/* ------------------------------------------------------------------ */
/* POST /api/cabanas/:id/book — double-booking                         */
/* ------------------------------------------------------------------ */
describe('POST /api/cabanas/:id/book — double booking', () => {
  it('returns 409 when cabana is already booked', async () => {
    const mapRes  = await req().get('/api/map');
    const cabana  = mapRes.body.grid.flat().find(c => c.type === 'W');

    // First booking succeeds
    await req()
      .post(`/api/cabanas/${cabana.id}/book`)
      .send({ room: '101', guestName: 'Alice Smith' });

    // Second booking rejected
    const res = await req()
      .post(`/api/cabanas/${cabana.id}/book`)
      .send({ room: '102', guestName: 'Bob Jones' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already booked/i);
  });

  it('allows a different cabana to still be booked', async () => {
    const mapRes   = await req().get('/api/map');
    const cabanas  = mapRes.body.grid.flat().filter(c => c.type === 'W');

    // Book the first cabana
    await req()
      .post(`/api/cabanas/${cabanas[0].id}/book`)
      .send({ room: '101', guestName: 'Alice Smith' });

    // Book a different one
    const res = await req()
      .post(`/api/cabanas/${cabanas[1].id}/book`)
      .send({ room: '102', guestName: 'Bob Jones' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Static file serving                                                 */
/* ------------------------------------------------------------------ */
describe('Static files', () => {
  it('serves index.html at /', async () => {
    const res = await req().get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Resort Cabana Booking');
  });
});
