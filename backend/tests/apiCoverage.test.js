const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const { importAllDatasets } = require('../seed/importData');
const { seedDemoAccounts } = require('../seed/seedDemo');

describe('Extended API Coverage: Users, Profile, Validation & All 5 Analytics Endpoints', () => {
  test('Validation rejects invalid request coordinates, negative weight, and invalid category', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Validator Citizen',
      email: 'val@test.com',
      password: 'Password123',
      area: 'Labbipet',
    });
    const token = reg.body.token;

    const badCat = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        wasteCategory: 'InvalidType',
        description: 'Some waste description',
        address: '10 Main Rd',
        area: 'Labbipet',
        latitude: 16.5,
        longitude: 80.6,
      });
    expect(badCat.statusCode).toBe(400);

    const badCoord = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        wasteCategory: 'Plastic',
        description: 'Some waste description',
        address: '10 Main Rd',
        area: 'Labbipet',
        latitude: 999,
        longitude: 80.6,
      });
    expect(badCoord.statusCode).toBe(400);
  });

  test('Admin user management, profile updates, and all 5 analytics endpoints with CSV dataset', async () => {
    await importAllDatasets({ logger: null });
    await seedDemoAccounts({ logger: null });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@ecotrack.example.com',
      password: 'EcoTrack@Demo2026',
    });
    const adminToken = adminLogin.body.token;

    // Profile update
    const profRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '+91-9999999999' });
    expect(profRes.statusCode).toBe(200);
    expect(profRes.body.user.phone).toBe('+91-9999999999');

    // User listing & pagination
    const usersRes = await request(app)
      .get('/api/users?role=CITIZEN&page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.statusCode).toBe(200);
    expect(usersRes.body.pagination.total).toBe(109);
    expect(usersRes.body.data).toHaveLength(10);

    // Prevent admin self-deactivation
    const selfDeactivate = await request(app)
      .put(`/api/users/${adminLogin.body.user._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(selfDeactivate.statusCode).toBe(400);

    // All 5 analytics endpoints return real aggregated CSV data
    const [ov, cat, mon, area, wrk] = await Promise.all([
      request(app).get('/api/analytics/overview').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/analytics/waste-categories').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/analytics/monthly').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/analytics/areas').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/analytics/workers').set('Authorization', `Bearer ${adminToken}`),
    ]);

    expect(ov.statusCode).toBe(200);
    expect(ov.body.data.totalRequests).toBe(500);
    expect(ov.body.data.completedCollections).toBe(250);
    expect(ov.body.data.totalBins).toBe(150);
    expect(ov.body.data.overflowingBins).toBe(8);

    expect(cat.statusCode).toBe(200);
    expect(cat.body.data).toHaveLength(6);

    expect(mon.statusCode).toBe(200);
    expect(mon.body.data.length).toBeGreaterThanOrEqual(6);

    expect(area.statusCode).toBe(200);
    expect(area.body.data.length).toBe(12);

    expect(wrk.statusCode).toBe(200);
    expect(wrk.body.data).toHaveLength(40);
  });

  test('Customer Live GPS request pinning and Worker live GPS fleet tracking', async () => {
    await importAllDatasets({ logger: null });
    await seedDemoAccounts();

    const [citizenLogin, workerLogin, adminLogin] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'usr0042@example.com', password: 'EcoTrack@Demo2026' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'usr0002@example.com', password: 'EcoTrack@Demo2026' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@ecotrack.example.com', password: 'EcoTrack@Demo2026' }),
    ]);

    const pinnedAt = new Date().toISOString();
    const gpsReq = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${citizenLogin.body.token}`)
      .send({
        wasteCategory: 'Plastic',
        description: 'Live GPS pinned plastic waste bag',
        address: '99 Benz Circle',
        area: 'Benz Circle',
        latitude: 16.506512,
        longitude: 80.648123,
        priority: 'High',
        locationSource: 'Live GPS',
        gpsAccuracyMeters: 12,
        gpsPinnedAt: pinnedAt,
      });

    expect(gpsReq.statusCode).toBe(201);
    expect(gpsReq.body.data.locationSource).toBe('Live GPS');
    expect(gpsReq.body.data.gpsAccuracyMeters).toBe(12);
    expect(gpsReq.body.data.gpsPinnedAt).toBeTruthy();

    const invalidTimestamp = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${citizenLogin.body.token}`)
      .send({
        wasteCategory: 'Plastic',
        description: 'Request with an invalid GPS timestamp',
        address: '100 Benz Circle',
        area: 'Benz Circle',
        latitude: 16.506512,
        longitude: 80.648123,
        locationSource: 'Live GPS',
        gpsPinnedAt: 'not-a-date',
      });
    expect(invalidTimestamp.statusCode).toBe(400);

    // Citizen cannot broadcast vehicle GPS
    const citizenLocAttempt = await request(app)
      .put('/api/workers/location')
      .set('Authorization', `Bearer ${citizenLogin.body.token}`)
      .send({ latitude: 16.5062, longitude: 80.648 });
    expect(citizenLocAttempt.statusCode).toBe(403);

    // Worker broadcasts live GPS coordinates
    const workerLocRes = await request(app)
      .put('/api/workers/location')
      .set('Authorization', `Bearer ${workerLogin.body.token}`)
      .send({
        latitude: 16.511234,
        longitude: 80.645678,
        accuracyMeters: 8,
        speedKmh: 24,
      });
    expect(workerLocRes.statusCode).toBe(200);
    expect(workerLocRes.body.data.currentLocation.latitude).toBe(16.511234);
    expect(workerLocRes.body.data.currentLocation.updatedAt).toBeTruthy();

    // Admin sees full fleet with live GPS marker; Worker sees only self
    const [adminFleet, workerFleet] = await Promise.all([
      request(app)
        .get('/api/workers/live-fleet')
        .set('Authorization', `Bearer ${adminLogin.body.token}`),
      request(app)
        .get('/api/workers/live-fleet')
        .set('Authorization', `Bearer ${workerLogin.body.token}`),
    ]);

    expect(adminFleet.statusCode).toBe(200);
    expect(adminFleet.body.data.length).toBeGreaterThan(0);
    expect(
      adminFleet.body.data.some((v) => v.hasLiveGps && v.latitude === 16.511234)
    ).toBe(true);
    expect(workerFleet.statusCode).toBe(200);
    expect(workerFleet.body.data).toHaveLength(1);
    expect(workerFleet.body.data[0].hasLiveGps).toBe(true);
    expect(workerFleet.body.data[0].latitude).toBe(16.511234);
  });
});
