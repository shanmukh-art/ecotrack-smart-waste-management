const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const WasteBin = require('../models/WasteBin');
const Notification = require('../models/Notification');
const { importAllDatasets } = require('../seed/importData');
const { seedDemoAccounts } = require('../seed/seedDemo');
const { resetDatabase } = require('../seed/resetDb');

describe('CSV Dataset Import, Demo Seeding & Smart Bin Simulation', () => {
  test('importAllDatasets imports all 1,940 CSV records with zero invalid rows and prevents duplicate imports', async () => {
    const firstRun = await importAllDatasets({ logger: null });

    expect(firstRun.verification).toEqual({
      users: 150,
      workers: 40,
      wasteBins: 150,
      wasteRequests: 500,
      assignments: 350,
      collections: 250,
      notifications: 500,
    });

    expect(firstRun.summary.users.invalid).toBe(0);
    expect(firstRun.summary.workers.invalid).toBe(0);
    expect(firstRun.summary.wasteBins.invalid).toBe(0);
    expect(firstRun.summary.wasteRequests.invalid).toBe(0);
    expect(firstRun.summary.assignments.invalid).toBe(0);
    expect(firstRun.summary.collections.invalid).toBe(0);
    expect(firstRun.summary.notifications.invalid).toBe(0);

    // Re-running import must skip duplicates cleanly
    const secondRun = await importAllDatasets({ logger: null });
    expect(secondRun.summary.users.inserted).toBe(0);
    expect(secondRun.summary.users.skippedDuplicate).toBe(150);
    expect(secondRun.summary.wasteRequests.skippedDuplicate).toBe(500);

    // Placeholder hash from CSV must still fail login before seedDemoAccounts
    const placeholderLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@ecotrack.example.com',
      password: 'EcoTrack@Demo2026',
    });
    expect(placeholderLogin.statusCode).toBe(401);

    // Running seedDemoAccounts enables demo login with bcrypt
    await seedDemoAccounts({ logger: null });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@ecotrack.example.com',
      password: 'EcoTrack@Demo2026',
    });
    expect(adminLogin.statusCode).toBe(200);
    expect(adminLogin.body.user.role).toBe('ADMIN');

    // Reset requires explicit confirmation
    await expect(resetDatabase({ confirmed: false, logger: null })).rejects.toThrow(/confirmation/i);
    const resetResult = await resetDatabase({ confirmed: true, logger: null });
    expect(resetResult.users).toBe(150);
    expect(await User.countDocuments()).toBe(0);
  });

  test('Smart bin status computation, simulation tick, and overflow alert generation', async () => {
    await User.create({
      userId: 'USR0001',
      name: 'Admin',
      email: 'admin.bin@test.com',
      password: 'Password123',
      role: 'ADMIN',
      isActive: true,
    });
    const login = await request(app).post('/api/auth/login').send({
      email: 'admin.bin@test.com',
      password: 'Password123',
    });
    const token = login.body.token;

    // Create bin at 92% (Full)
    const createRes = await request(app)
      .post('/api/bins')
      .set('Authorization', `Bearer ${token}`)
      .send({
        locationName: 'Benz Circle Junction',
        area: 'Benz Circle',
        latitude: 16.506,
        longitude: 80.648,
        capacity: 250,
        currentFillPercentage: 92,
        wasteCategory: 'Plastic',
      });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.status).toBe('Full');

    // Update bin to 98% -> Overflowing + creates Alert notification
    const updateRes = await request(app)
      .put(`/api/bins/${createRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ currentFillPercentage: 98 });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.status).toBe('Overflowing');

    const alerts = await Notification.find({ type: 'Alert' });
    expect(alerts.length).toBeGreaterThanOrEqual(1);

    // Run simulation tick
    const simRes = await request(app)
      .post('/api/bins/simulate')
      .set('Authorization', `Bearer ${token}`)
      .send({ maxDelta: 5 });
    expect(simRes.statusCode).toBe(200);
    expect(simRes.body.data.totalChecked).toBe(1);

    // Empty bin resets to 0% Normal
    const emptyRes = await request(app)
      .put(`/api/bins/${createRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ emptyBin: true });
    expect(emptyRes.statusCode).toBe(200);
    expect(emptyRes.body.data.currentFillPercentage).toBe(0);
    expect(emptyRes.body.data.status).toBe('Normal');

    // Invalid coordinates rejected
    const badBin = await request(app)
      .post('/api/bins')
      .set('Authorization', `Bearer ${token}`)
      .send({
        locationName: 'Invalid Coords',
        area: 'Poranki',
        latitude: 120,
        longitude: 80,
        capacity: 150,
      });
    expect(badBin.statusCode).toBe(400);
  });
});
