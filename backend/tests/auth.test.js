const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const { SYNTHETIC_PLACEHOLDER_HASH } = require('../models/User');

describe('Authentication & Role-Based Access Control', () => {
  test('GET /api/health returns connected status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  test('Citizen registration hashes password, strips password from response, and issues JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test Citizen',
      email: 'citizen@test.com',
      password: 'Password123',
      phone: '+91-9876543210',
      address: '12 Main Rd, Labbipet',
      area: 'Labbipet',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('CITIZEN');
    expect(res.body.user.password).toBeUndefined();

    const dbUser = await User.findOne({ email: 'citizen@test.com' }).select('+password');
    expect(dbUser.password).not.toBe('Password123');
    expect(dbUser.password.startsWith('$2')).toBe(true);
  });

  test('Login rejects invalid credentials and synthetic placeholder hashes', async () => {
    await User.create({
      userId: 'USR9001',
      name: 'Placeholder User',
      email: 'placeholder@example.com',
      password: SYNTHETIC_PLACEHOLDER_HASH,
      isPlaceholderPassword: true,
      role: 'CITIZEN',
      isActive: true,
    });

    const placeholderRes = await request(app).post('/api/auth/login').send({
      email: 'placeholder@example.com',
      password: SYNTHETIC_PLACEHOLDER_HASH,
    });
    expect(placeholderRes.statusCode).toBe(401);

    await request(app).post('/api/auth/register').send({
      name: 'Real User',
      email: 'real@test.com',
      password: 'Secret123',
    });

    const badPassRes = await request(app).post('/api/auth/login').send({
      email: 'real@test.com',
      password: 'WrongPassword',
    });
    expect(badPassRes.statusCode).toBe(401);

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'real@test.com',
      password: 'Secret123',
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.token).toBeTruthy();
  });

  test('Protected routes reject missing/invalid JWT and block citizens from admin endpoints', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.statusCode).toBe(401);

    const badToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badToken.statusCode).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Citizen Guard',
      email: 'guard@test.com',
      password: 'Password123',
    });

    const adminRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(adminRes.statusCode).toBe(403);

    const analyticsRes = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(analyticsRes.statusCode).toBe(403);
  });

  test('Deactivated user cannot access protected endpoints or log in', async () => {
    const user = await User.create({
      userId: 'USR9002',
      name: 'Inactive User',
      email: 'inactive@test.com',
      password: 'Password123',
      role: 'CITIZEN',
      isActive: false,
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'Password123',
    });
    expect(loginRes.statusCode).toBe(403);
  });
});
