import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-shelflife';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: Household } = await import('../models/Household.js');

let mongoServer;

const baseUser = {
  name: 'Alice',
  email: 'alice@example.com',
  password: 'Password123!',
};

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
    User.deleteMany({}),
    Household.deleteMany({}),
  ]);
});

describe('Auth', () => {
  it('registers by creating a new household and returns token/user/household', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...baseUser, householdName: 'Alice House' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({
      name: 'Alice',
      email: 'alice@example.com',
    });
    expect(res.body.household).toMatchObject({ name: 'Alice House' });
    expect(res.body.household.inviteCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(res.body.user.notificationPreferences).toEqual({
      emailEnabled: true,
      reminderDaysBefore: 2,
    });
  });

  it('registers by joining an existing household via inviteCode', async () => {
    const first = await request(app)
      .post('/api/auth/register')
      .send({ ...baseUser, householdName: 'Shared House' });

    const inviteCode = first.body.household.inviteCode;
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'Password123!',
        inviteCode,
      });

    expect(res.status).toBe(201);
    expect(res.body.household.id).toBe(first.body.household.id);
    expect(res.body.user.householdId).toBe(first.body.household.id);
  });

  it('logs in and returns token/user/household', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ ...baseUser, householdName: 'Alice House' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: baseUser.email, password: baseUser.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe(baseUser.email);
    expect(res.body.household.inviteCode).toMatch(/^[A-Z0-9]{6}$/);
  });

  it('rejects invalid login', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ ...baseUser, householdName: 'Alice House' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: baseUser.email, password: 'wrongpass' });

    expect(res.status).toBe(401);
  });

  it('returns 401 for unauthenticated protected requests', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(401);
  });

  it('returns current user via /me and updates preferences', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ ...baseUser, householdName: 'Alice House' });

    const token = reg.body.token;

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(baseUser.email);
    expect(me.body.household.inviteCode).toBe(reg.body.household.inviteCode);

    const pref = await request(app)
      .patch('/api/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ notificationPreferences: { emailEnabled: false, reminderDaysBefore: 5 } });

    expect(pref.status).toBe(200);
    expect(pref.body.user.notificationPreferences).toEqual({
      emailEnabled: false,
      reminderDaysBefore: 5,
    });
  });
});
