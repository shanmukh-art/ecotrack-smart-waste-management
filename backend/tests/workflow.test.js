const request = require('supertest');
const app = require('../app');
const User = require('../models/User');

const createAndLogin = async ({ userId, name, email, password, role, area = 'Labbipet' }) => {
  await User.create({
    userId,
    name,
    email,
    password,
    role,
    area,
    isActive: true,
    isPlaceholderPassword: false,
  });
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body;
};

describe('End-to-End Waste Request, Assignment, Collection, Notification & Analytics Workflow', () => {
  test('Full lifecycle: Citizen submits -> Admin assigns -> Worker accepts/starts/completes -> Notifications & Analytics update', async () => {
    const adminAuth = await createAndLogin({
      userId: 'USR0001',
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'AdminPassword1',
      role: 'ADMIN',
    });

    const citizenAuth = await createAndLogin({
      userId: 'USR0042',
      name: 'Citizen One',
      email: 'citizen1@test.com',
      password: 'CitizenPassword1',
      role: 'CITIZEN',
      area: 'Poranki',
    });

    // Admin creates two workers
    const w1Res = await request(app)
      .post('/api/workers')
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        name: 'Worker One',
        email: 'worker1@test.com',
        password: 'WorkerPassword1',
        phone: '+91-9000000001',
        assignedArea: 'Poranki',
        vehicleNumber: 'AP16-1111',
        vehicleType: 'Van',
        dailyCapacityKg: 250,
      });
    expect(w1Res.statusCode).toBe(201);
    const worker1 = w1Res.body.data;

    const w2Res = await request(app)
      .post('/api/workers')
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        name: 'Worker Two',
        email: 'worker2@test.com',
        password: 'WorkerPassword2',
        phone: '+91-9000000002',
        assignedArea: 'Labbipet',
        vehicleNumber: 'AP16-2222',
        vehicleType: 'Truck',
        dailyCapacityKg: 400,
      });
    expect(w2Res.statusCode).toBe(201);

    const worker1Login = await request(app).post('/api/auth/login').send({
      email: 'worker1@test.com',
      password: 'WorkerPassword1',
    });
    const worker2Login = await request(app).post('/api/auth/login').send({
      email: 'worker2@test.com',
      password: 'WorkerPassword2',
    });

    // Citizen submits request
    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${citizenAuth.token}`)
      .send({
        wasteCategory: 'Plastic',
        description: 'Large bundle of recyclable plastic bottles near park',
        address: '44, Poranki, Vijayawada',
        area: 'Poranki',
        latitude: 16.4553,
        longitude: 80.7091,
        priority: 'High',
      });
    expect(reqRes.statusCode).toBe(201);
    expect(reqRes.body.data.status).toBe('Pending');
    const createdRequest = reqRes.body.data;

    // Admin assigns Worker 1
    const assignRes = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        requestId: createdRequest._id,
        workerId: worker1._id,
        scheduledDate: '2026-12-20',
        remarks: 'Morning route',
      });
    expect(assignRes.statusCode).toBe(201);
    expect(assignRes.body.data.status).toBe('Assigned');
    const assignment = assignRes.body.data;

    // Worker 2 must NOT be able to view or modify Worker 1's assignment
    const forbiddenTaskGet = await request(app)
      .get(`/api/assignments/${assignment._id}`)
      .set('Authorization', `Bearer ${worker2Login.body.token}`);
    expect(forbiddenTaskGet.statusCode).toBe(403);

    const forbiddenTaskPut = await request(app)
      .put(`/api/assignments/${assignment._id}`)
      .set('Authorization', `Bearer ${worker2Login.body.token}`)
      .send({ status: 'Accepted' });
    expect(forbiddenTaskPut.statusCode).toBe(403);

    // Worker 1 views tasks & accepts
    const myTasks = await request(app)
      .get('/api/workers/tasks')
      .set('Authorization', `Bearer ${worker1Login.body.token}`);
    expect(myTasks.statusCode).toBe(200);
    expect(myTasks.body.data).toHaveLength(1);

    const acceptRes = await request(app)
      .put(`/api/requests/${createdRequest._id}/status`)
      .set('Authorization', `Bearer ${worker1Login.body.token}`)
      .send({ status: 'Accepted' });
    expect(acceptRes.statusCode).toBe(200);
    expect(acceptRes.body.data.status).toBe('Accepted');

    // Invalid jump directly from Accepted -> Pending must fail
    const badJump = await request(app)
      .put(`/api/requests/${createdRequest._id}/status`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ status: 'Pending' });
    expect(badJump.statusCode).toBe(400);

    // Worker 1 starts collection
    const startRes = await request(app)
      .put(`/api/requests/${createdRequest._id}/status`)
      .set('Authorization', `Bearer ${worker1Login.body.token}`)
      .send({ status: 'In Progress' });
    expect(startRes.statusCode).toBe(200);
    expect(startRes.body.data.status).toBe('In Progress');

    // Worker 1 completes collection
    const colRes = await request(app)
      .post('/api/collections')
      .set('Authorization', `Bearer ${worker1Login.body.token}`)
      .send({
        requestId: createdRequest._id,
        collectedWeight: 42.5,
        disposalMethod: 'Recycling',
        remarks: 'Collected cleanly',
      });
    expect(colRes.statusCode).toBe(201);
    expect(colRes.body.data.collectedWeight).toBe(42.5);

    // Citizen receives notifications and can mark them read
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${citizenAuth.token}`);
    expect(notifRes.statusCode).toBe(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(4);

    const readAllRes = await request(app)
      .put('/api/notifications/read-all')
      .set('Authorization', `Bearer ${citizenAuth.token}`);
    expect(readAllRes.statusCode).toBe(200);

    // Analytics reflect the completed collection
    const overviewRes = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(overviewRes.statusCode).toBe(200);
    expect(overviewRes.body.data.completedCollections).toBe(1);
    expect(overviewRes.body.data.totalCollectedWeightKg).toBe(42.5);
    expect(overviewRes.body.data.requestCompletionPercentage).toBe(100);
  });

  test('Citizen can cancel own Pending request and cannot cancel another citizen request', async () => {
    const c1 = await createAndLogin({
      userId: 'USR0043',
      name: 'Citizen A',
      email: 'ca@test.com',
      password: 'Password123',
      role: 'CITIZEN',
    });
    const c2 = await createAndLogin({
      userId: 'USR0044',
      name: 'Citizen B',
      email: 'cb@test.com',
      password: 'Password123',
      role: 'CITIZEN',
    });

    const req1 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${c1.token}`)
      .send({
        wasteCategory: 'Organic',
        description: 'Garden trimmings',
        address: '10, Labbipet',
        area: 'Labbipet',
        latitude: 16.506,
        longitude: 80.641,
      });

    const otherCancel = await request(app)
      .put(`/api/requests/${req1.body.data._id}/status`)
      .set('Authorization', `Bearer ${c2.token}`)
      .send({ status: 'Cancelled' });
    expect(otherCancel.statusCode).toBe(403);

    const ownCancel = await request(app)
      .put(`/api/requests/${req1.body.data._id}/status`)
      .set('Authorization', `Bearer ${c1.token}`)
      .send({ status: 'Cancelled' });
    expect(ownCancel.statusCode).toBe(200);
    expect(ownCancel.body.data.status).toBe('Cancelled');
  });
});
