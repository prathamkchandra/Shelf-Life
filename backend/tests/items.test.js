import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import app from '../app.js';
import PantryItem from '../models/PantryItem.js';
import { addDays } from '../utils/dates.js';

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

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await PantryItem.deleteMany({});
});

describe('GET /api/health', () => {
  it('reports a healthy API', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});

describe('POST /api/items', () => {
  it('creates an item and computes the urgency virtual accurately', async () => {
    const expired = await request(app)
      .post('/api/items')
      .send(validItem({ name: 'Old Yogurt', expiryDate: dateOnly(-1) }));
    const expiring = await request(app)
      .post('/api/items')
      .send(validItem({ name: 'Fresh Bread', category: 'Grains', expiryDate: dateOnly(3) }));
    const fresh = await request(app)
      .post('/api/items')
      .send(validItem({ name: 'Basmati Rice', category: 'Other', expiryDate: dateOnly(10) }));

    expect(expired.status).toBe(201);
    expect(expired.body).toMatchObject({
      name: 'Old Yogurt',
      urgency: 'expired',
      daysUntilExpiry: -1,
      status: 'active',
    });

    expect(expiring.status).toBe(201);
    expect(expiring.body.urgency).toBe('expiring_soon');
    expect(expiring.body.daysUntilExpiry).toBe(3);

    expect(fresh.status).toBe(201);
    expect(fresh.body.urgency).toBe('fresh');
    expect(fresh.body.daysUntilExpiry).toBe(10);

    // Virtuals and defaults survive serialization.
    expect(fresh.body.unit).toBe('L');
    expect(fresh.body).toHaveProperty('createdAt');
    expect(fresh.body).toHaveProperty('_id');
  });

  it('applies model defaults when optional fields are omitted', async () => {
    const response = await request(app).post('/api/items').send({
      name: 'Mystery Berries',
      expiryDate: dateOnly(2),
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      category: 'Other',
      quantity: 1,
      unit: 'pcs',
      status: 'active',
      urgency: 'expiring_soon',
    });
  });

  it('returns 400 when required fields are missing', async () => {
    const response = await request(app).post('/api/items').send({ category: 'Dairy' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    const fields = response.body.details.map((detail) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'expiryDate']));
  });

  it('returns 400 for an invalid quantity or category', async () => {
    const zeroQuantity = await request(app)
      .post('/api/items')
      .send(validItem({ quantity: 0 }));

    expect(zeroQuantity.status).toBe(400);
    expect(zeroQuantity.body.details[0]).toMatchObject({ field: 'quantity' });

    const invalidCategory = await request(app)
      .post('/api/items')
      .send(validItem({ category: 'Snacks' }));

    expect(invalidCategory.status).toBe(400);
    expect(invalidCategory.body.details[0].field).toBe('category');
  });

  it('rejects names longer than 80 characters', async () => {
    const response = await request(app)
      .post('/api/items')
      .send(validItem({ name: 'x'.repeat(81) }));

    expect(response.status).toBe(400);
    expect(response.body.details[0].field).toBe('name');
  });
});

describe('GET /api/items', () => {
  beforeEach(async () => {
    await PantryItem.create([
      // Inserted out of order to prove server-side sorting.
      validItem({ name: 'Cheddar', expiryDate: dateOnly(10) }),
      validItem({ name: 'Milk', expiryDate: dateOnly(2) }),
      validItem({ name: 'Almond Milk', category: 'Beverages', expiryDate: dateOnly(5) }),
      validItem({ name: 'Bread', category: 'Grains', expiryDate: dateOnly(1) }),
      validItem({ name: 'Old Butter', expiryDate: dateOnly(-2), status: 'consumed' }),
    ]);
  });

  it('returns active items sorted by expiryDate ascending by default', async () => {
    const response = await request(app).get('/api/items');

    expect(response.status).toBe(200);
    expect(response.body.map((item) => item.name)).toEqual([
      'Bread',
      'Milk',
      'Almond Milk',
      'Cheddar',
    ]);
    expect(response.body.every((item) => item.status === 'active')).toBe(true);
  });

  it('filters by category', async () => {
    const response = await request(app).get('/api/items').query({ category: 'Dairy' });

    expect(response.status).toBe(200);
    expect(response.body.map((item) => item.name)).toEqual(['Milk', 'Cheddar']);
  });

  it('performs case-insensitive search on name', async () => {
    const response = await request(app).get('/api/items').query({ search: 'MILK' });

    expect(response.status).toBe(200);
    expect(response.body.map((item) => item.name)).toEqual(['Milk', 'Almond Milk']);
    expect(response.body[0].expiryDate <= response.body[1].expiryDate).toBe(true);
  });

  it('returns archived items when status=all', async () => {
    const response = await request(app).get('/api/items').query({ status: 'all' });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(5);
    expect(response.body.map((item) => item.name)).toContain('Old Butter');
  });

  it('filters history by a concrete status', async () => {
    const response = await request(app).get('/api/items').query({ status: 'consumed' });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe('Old Butter');
  });

  it('rejects an unsupported status filter', async () => {
    const response = await request(app).get('/api/items').query({ status: 'rotten' });

    expect(response.status).toBe(400);
  });
});

describe('PATCH /api/items/:id', () => {
  it('updates status to consumed and archives the urgency', async () => {
    const item = await PantryItem.create(validItem());

    const response = await request(app)
      .patch(`/api/items/${item._id}`)
      .send({ status: 'consumed' });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('consumed');
    expect(response.body.urgency).toBe('archived');
    expect(response.body.daysUntilExpiry).toBe(5);

    const stored = await PantryItem.findById(item._id);
    expect(stored.status).toBe('consumed');
  });

  it('updates editable fields with validation applied', async () => {
    const item = await PantryItem.create(validItem());

    const response = await request(app)
      .patch(`/api/items/${item._id}`)
      .send({ name: 'Oat Milk', quantity: 3, category: 'Beverages' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      name: 'Oat Milk',
      quantity: 3,
      category: 'Beverages',
    });
  });

  it('returns 400 on a malformed ObjectId', async () => {
    const response = await request(app)
      .patch('/api/items/not-a-valid-id')
      .send({ status: 'consumed' });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/invalid item id/i);
  });

  it('returns 404 for a valid but non-existent ObjectId', async () => {
    const response = await request(app)
      .patch(`/api/items/${new mongoose.Types.ObjectId()}`)
      .send({ status: 'consumed' });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Item not found');
  });
});

describe('GET /api/items/stats', () => {
  it('calculates counts, expiringSoonCount and saveRate accurately', async () => {
    await PantryItem.create([
      validItem({ name: 'Expired', expiryDate: dateOnly(-2) }),
      validItem({ name: 'Expiring in 3', expiryDate: dateOnly(3) }),
      validItem({ name: 'Borderline 4', expiryDate: dateOnly(4) }),
      validItem({ name: 'Fresh', expiryDate: dateOnly(10) }),
      validItem({ name: 'Eaten', expiryDate: dateOnly(-1), status: 'consumed' }),
      validItem({ name: 'Tossed', expiryDate: dateOnly(2), status: 'wasted' }),
    ]);

    const response = await request(app).get('/api/items/stats');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      activeCount: 4,
      consumedCount: 1,
      wastedCount: 1,
      expiringSoonCount: 2,
      saveRate: 50,
    });
  });

  it('defaults saveRate to 100 when nothing has been resolved', async () => {
    await PantryItem.create(validItem({ expiryDate: dateOnly(10) }));

    const response = await request(app).get('/api/items/stats');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      activeCount: 1,
      consumedCount: 0,
      wastedCount: 0,
      expiringSoonCount: 0,
      saveRate: 100,
    });
  });

  it('returns a zeroed snapshot for an empty pantry', async () => {
    const response = await request(app).get('/api/items/stats');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      activeCount: 0,
      consumedCount: 0,
      wastedCount: 0,
      expiringSoonCount: 0,
      saveRate: 100,
    });
  });
});

describe('DELETE /api/items/:id', () => {
  it('removes the item and returns 404 on a second delete', async () => {
    const item = await PantryItem.create(validItem());

    const firstDelete = await request(app).delete(`/api/items/${item._id}`);
    expect(firstDelete.status).toBe(200);
    expect(firstDelete.body.message).toBe('Item deleted');

    expect(await PantryItem.findById(item._id)).toBeNull();

    const secondDelete = await request(app).delete(`/api/items/${item._id}`);
    expect(secondDelete.status).toBe(404);
  });

  it('returns 400 for a malformed ObjectId', async () => {
    const response = await request(app).delete('/api/items/nope');

    expect(response.status).toBe(400);
  });
});
