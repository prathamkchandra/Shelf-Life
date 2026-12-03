import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-shelflife';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../app.js');
const { default: PantryItem } = await import('../models/PantryItem.js');
const { default: User } = await import('../models/User.js');
const { default: Household } = await import('../models/Household.js');
const { addDays, startOfUtcDay } = await import('../utils/dates.js');

let mongoServer;

const dateOnly = (daysFromToday) =>
  addDays(new Date(), daysFromToday).toISOString().slice(0, 10);

const validItem = (overrides = {}) => ({
  name: 'Whole Milk',
  category: 'Dairy',
  quantity: 1,
  unit: 'L',
  expiryDate: dateOnly(5),
  ...overrides,
});

async function registerUser({ name, email, password = 'Password123!', householdName, inviteCode }) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password, ...(householdName ? { householdName } : {}), ...(inviteCode ? { inviteCode } : {}) });
  expect(res.status).toBe(201);
  return res.body;
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    PantryItem.deleteMany({}),
    User.deleteMany({}),
    Household.deleteMany({}),
  ]);
});

describe('GET /api/health', () => {
  it('reports a healthy API', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});

describe('Auth protection', () => {
  it('returns 401 on unauthenticated item requests', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/items', () => {
  it('creates an item and computes urgency virtual accurately', async () => {
    const { token } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });

    const expired = await request(app).post('/api/items').set(auth(token)).send(validItem({ name: 'Old Yogurt', expiryDate: dateOnly(-1) }));
    const expiring = await request(app).post('/api/items').set(auth(token)).send(validItem({ name: 'Fresh Bread', category: 'Grains', expiryDate: dateOnly(3) }));
    const fresh = await request(app).post('/api/items').set(auth(token)).send(validItem({ name: 'Basmati Rice', category: 'Other', expiryDate: dateOnly(10) }));

    expect(expired.status).toBe(201);
    expect(expired.body).toMatchObject({ name: 'Old Yogurt', urgency: 'expired', daysUntilExpiry: -1, status: 'active' });
    expect(expiring.body.urgency).toBe('expiring_soon');
    expect(fresh.body.urgency).toBe('fresh');
  });

  it('returns 400 on missing required fields or invalid quantity', async () => {
    const { token } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });

    const missing = await request(app).post('/api/items').set(auth(token)).send({ category: 'Dairy' });
    expect(missing.status).toBe(400);
    expect(missing.body.details.map((d) => d.field)).toEqual(expect.arrayContaining(['name', 'expiryDate']));

    const badQty = await request(app).post('/api/items').set(auth(token)).send(validItem({ quantity: 0 }));
    expect(badQty.status).toBe(400);
  });
});

describe('GET /api/items filtering & pagination', () => {
  it('filters by category, search, and sorts by expiryDate ascending', async () => {
    const { token, household } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });
    const user = await User.findOne({ email: 'a@example.com' });

    await PantryItem.create([
      { ...validItem({ name: 'Cheddar', expiryDate: dateOnly(10) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Milk', expiryDate: dateOnly(2) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Almond Milk', category: 'Beverages', expiryDate: dateOnly(5) }), householdId: household.id, addedBy: user._id },
    ]);

    const byCategory = await request(app).get('/api/items').set(auth(token)).query({ category: 'Dairy' });
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.data.map((i) => i.name)).toEqual(['Milk', 'Cheddar']);

    const bySearch = await request(app).get('/api/items').set(auth(token)).query({ search: 'milk' });
    expect(bySearch.status).toBe(200);
    expect(bySearch.body.data.map((i) => i.name)).toEqual(['Milk', 'Almond Milk']);
  });

  it('supports expiryWindow filtering (today, tomorrow, expired) and pagination metadata', async () => {
    const { token, household } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });
    const user = await User.findOne({ email: 'a@example.com' });

    await PantryItem.insertMany([
      { ...validItem({ name: 'Expired', expiryDate: dateOnly(-1) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Today', expiryDate: dateOnly(0) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Tomorrow', expiryDate: dateOnly(1) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Soon', expiryDate: dateOnly(3) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Fresh', expiryDate: dateOnly(10) }), householdId: household.id, addedBy: user._id },
    ]);

    const today = await request(app).get('/api/items').set(auth(token)).query({ expiryWindow: 'today' });
    expect(today.body.data.map((i) => i.name)).toEqual(['Today']);

    const tomorrow = await request(app).get('/api/items').set(auth(token)).query({ expiryWindow: 'tomorrow' });
    expect(tomorrow.body.data.map((i) => i.name)).toEqual(['Tomorrow']);

    const expired = await request(app).get('/api/items').set(auth(token)).query({ expiryWindow: 'expired' });
    expect(expired.body.data.map((i) => i.name)).toEqual(['Expired']);

    const expiringSoon = await request(app).get('/api/items').set(auth(token)).query({ expiryWindow: 'expiring_soon' });
    expect(expiringSoon.body.data.map((i) => i.name)).toEqual(['Today', 'Tomorrow', 'Soon']);
    expect(expiringSoon.body.data.map((i) => i.name)).not.toContain('Expired');

    const page1 = await request(app).get('/api/items').set(auth(token)).query({ page: 1, limit: 2 });
    expect(page1.body.pagination).toEqual({ total: 5, page: 1, limit: 2, totalPages: 3 });
    expect(page1.body.data).toHaveLength(2);

    const page2 = await request(app).get('/api/items').set(auth(token)).query({ page: 2, limit: 2 });
    expect(page2.body.pagination.page).toBe(2);
    expect(page2.body.data).toHaveLength(2);
  });
});

describe('Household isolation', () => {
  it('prevents Household A from reading/modifying Household B items', async () => {
    const a = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });
    const b = await registerUser({ name: 'B', email: 'b@example.com', householdName: 'B House' });

    const created = await request(app).post('/api/items').set(auth(a.token)).send(validItem({ name: 'A Milk' }));
    expect(created.status).toBe(201);

    const listB = await request(app).get('/api/items').set(auth(b.token));
    expect(listB.body.data).toHaveLength(0);

    const patchB = await request(app).patch(`/api/items/${created.body._id}`).set(auth(b.token)).send({ status: 'consumed' });
    expect(patchB.status).toBe(404);

    const deleteB = await request(app).delete(`/api/items/${created.body._id}`).set(auth(b.token));
    expect(deleteB.status).toBe(404);

    const listA = await request(app).get('/api/items').set(auth(a.token));
    expect(listA.body.data).toHaveLength(1);
  });
});

describe('PATCH /api/items/:id', () => {
  it('updates status to consumed and sets resolvedAt/archived urgency', async () => {
    const { token } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });
    const created = await request(app).post('/api/items').set(auth(token)).send(validItem());

    const res = await request(app).patch(`/api/items/${created.body._id}`).set(auth(token)).send({ status: 'consumed' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('consumed');
    expect(res.body.urgency).toBe('archived');
    expect(res.body.resolvedAt).toBeTruthy();
  });

  it('returns 400 on malformed ObjectId and 404 on missing item', async () => {
    const { token } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });

    const bad = await request(app).patch('/api/items/not-an-id').set(auth(token)).send({ status: 'consumed' });
    expect(bad.status).toBe(400);

    const missing = await request(app).patch(`/api/items/${new mongoose.Types.ObjectId()}`).set(auth(token)).send({ status: 'consumed' });
    expect(missing.status).toBe(404);
  });
});

describe('GET /api/items/stats and history', () => {
  it('calculates stats accurately', async () => {
    const { token, household } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });
    const user = await User.findOne({ email: 'a@example.com' });

    await PantryItem.insertMany([
      { ...validItem({ name: 'Expired', expiryDate: dateOnly(-2) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Today', expiryDate: dateOnly(0) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Tomorrow', expiryDate: dateOnly(1) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'In3', expiryDate: dateOnly(3) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Fresh', expiryDate: dateOnly(10) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Consumed', status: 'consumed', resolvedAt: new Date() }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'Wasted', status: 'wasted', resolvedAt: new Date() }), householdId: household.id, addedBy: user._id },
    ]);

    const res = await request(app).get('/api/items/stats').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      activeCount: 5,
      consumedCount: 1,
      wastedCount: 1,
      expiredCount: 1,
      expiringTodayCount: 1,
      expiringTomorrowCount: 1,
      expiringSoonCount: 3, // excludes expired
      saveRate: 50,
    });
  });

  it('returns 30-day stats history with saveRate', async () => {
    const { token, household } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });
    const user = await User.findOne({ email: 'a@example.com' });
    const today = startOfUtcDay();

    await PantryItem.insertMany([
      { ...validItem({ name: 'C1', status: 'consumed', resolvedAt: addDays(today, -1) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'W1', status: 'wasted', resolvedAt: addDays(today, -1) }), householdId: household.id, addedBy: user._id },
      { ...validItem({ name: 'C2', status: 'consumed', resolvedAt: addDays(today, -2) }), householdId: household.id, addedBy: user._id },
    ]);

    const res = await request(app).get('/api/items/stats/history').set(auth(token));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(30);

    const day1 = res.body.find((d) => d.date === addDays(today, -1).toISOString().slice(0, 10));
    expect(day1).toMatchObject({ consumed: 1, wasted: 1, saveRate: 50 });
    expect(res.body[0].date <= res.body[29].date).toBe(true);
  });
});

describe('DELETE /api/items/:id', () => {
  it('removes the item', async () => {
    const { token } = await registerUser({ name: 'A', email: 'a@example.com', householdName: 'A House' });
    const created = await request(app).post('/api/items').set(auth(token)).send(validItem());

    const del = await request(app).delete(`/api/items/${created.body._id}`).set(auth(token));
    expect(del.status).toBe(200);

    const del2 = await request(app).delete(`/api/items/${created.body._id}`).set(auth(token));
    expect(del2.status).toBe(404);
  });
});
