const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Worker = require('../models/Worker');
const WasteBin = require('../models/WasteBin');
const WasteRequest = require('../models/WasteRequest');
const Collection = require('../models/Collection');
const { executeTool, getToolsForRole } = require('../services/chatService');

const authTokenFor = async (email, password) => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
};

describe('Role-Based AI Chatbot Service & API', () => {
  let adminUser;
  let citizenOne;
  let citizenTwo;
  let workerUserOne;
  let workerUserTwo;
  let workerOne;
  let workerTwo;

  beforeEach(async () => {
    adminUser = await User.create({
      userId: 'USR8001',
      name: 'Chat Admin',
      email: 'chat.admin@test.com',
      password: 'Password123',
      role: 'ADMIN',
      area: 'Vijayawada',
      isActive: true,
    });

    citizenOne = await User.create({
      userId: 'USR8002',
      name: 'Citizen One',
      email: 'chat.c1@test.com',
      password: 'Password123',
      role: 'CITIZEN',
      area: 'Labbipet',
      isActive: true,
    });

    citizenTwo = await User.create({
      userId: 'USR8003',
      name: 'Citizen Two',
      email: 'chat.c2@test.com',
      password: 'Password123',
      role: 'CITIZEN',
      area: 'Poranki',
      isActive: true,
    });

    workerUserOne = await User.create({
      userId: 'USR8004',
      name: 'Worker One',
      email: 'chat.w1@test.com',
      password: 'Password123',
      role: 'WORKER',
      area: 'Labbipet',
      isActive: true,
    });

    workerUserTwo = await User.create({
      userId: 'USR8005',
      name: 'Worker Two',
      email: 'chat.w2@test.com',
      password: 'Password123',
      role: 'WORKER',
      area: 'Poranki',
      isActive: true,
    });

    workerOne = await Worker.create({
      userId: workerUserOne._id,
      workerId: 'WRK8001',
      employeeCode: 'ECO-W8001',
      assignedArea: 'Labbipet',
      availability: 'Available',
      contactNumber: '+91-9000000001',
      vehicleType: 'Van',
      vehicleNumber: 'AP16EC8001',
    });

    workerTwo = await Worker.create({
      userId: workerUserTwo._id,
      workerId: 'WRK8002',
      employeeCode: 'ECO-W8002',
      assignedArea: 'Poranki',
      availability: 'Available',
      contactNumber: '+91-9000000002',
      vehicleType: 'Truck',
      vehicleNumber: 'AP16EC8002',
    });

    await WasteBin.create({
      binId: 'BIN8001',
      binCode: 'VJA-BIN-8001',
      locationName: 'Labbipet Center',
      area: 'Labbipet',
      latitude: 16.5062,
      longitude: 80.6416,
      capacity: 120,
      currentFillPercentage: 65,
      wasteCategory: 'Plastic',
      status: 'Moderate',
    });
  });

  test('GET /api/chat/capabilities requires JWT and scopes tools per role', async () => {
    const unauth = await request(app).get('/api/chat/capabilities');
    expect(unauth.statusCode).toBe(401);

    const citizenToken = await authTokenFor('chat.c1@test.com', 'Password123');
    const workerToken = await authTokenFor('chat.w1@test.com', 'Password123');
    const adminToken = await authTokenFor('chat.admin@test.com', 'Password123');

    const [cRes, wRes, aRes] = await Promise.all([
      request(app).get('/api/chat/capabilities').set('Authorization', `Bearer ${citizenToken}`),
      request(app).get('/api/chat/capabilities').set('Authorization', `Bearer ${workerToken}`),
      request(app).get('/api/chat/capabilities').set('Authorization', `Bearer ${adminToken}`),
    ]);

    expect(cRes.statusCode).toBe(200);
    expect(wRes.statusCode).toBe(200);
    expect(aRes.statusCode).toBe(200);

    const cTools = cRes.body.data.tools.map((t) => t.name);
    const wTools = wRes.body.data.tools.map((t) => t.name);
    const aTools = aRes.body.data.tools.map((t) => t.name);

    expect(cTools).toContain('create_waste_request');
    expect(cTools).not.toContain('assign_worker');
    expect(cTools).not.toContain('accept_task');

    expect(wTools).toContain('accept_task');
    expect(wTools).toContain('complete_collection');
    expect(wTools).not.toContain('assign_worker');
    expect(wTools).not.toContain('simulate_bins');

    expect(aTools).toContain('assign_worker');
    expect(aTools).toContain('simulate_bins');
    expect(aTools).toContain('toggle_user_status');
    expect(getToolsForRole('ADMIN').length).toBeGreaterThan(getToolsForRole('CITIZEN').length);
  });

  test('POST /api/chat validates auth and message payload', async () => {
    const noAuth = await request(app).post('/api/chat').send({ message: 'hello' });
    expect(noAuth.statusCode).toBe(401);

    const token = await authTokenFor('chat.c1@test.com', 'Password123');
    const emptyMsg = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: '   ' });
    expect(emptyMsg.statusCode).toBe(400);
  });

  test('executeTool enforces RBAC boundaries across Citizen, Worker, and Admin', async () => {
    await expect(
      executeTool('assign_worker', { requestId: 'REQ00001', workerIdentifier: 'WRK8001' }, citizenOne)
    ).rejects.toThrow(/not permitted/i);

    await expect(
      executeTool('simulate_bins', {}, workerUserOne)
    ).rejects.toThrow(/not permitted/i);

    await expect(
      executeTool('create_waste_request', { wasteCategory: 'Plastic' }, workerUserOne)
    ).rejects.toThrow(/not permitted/i);

    const created = await executeTool(
      'create_waste_request',
      {
        wasteCategory: 'Plastic',
        description: 'Overflowing recycling crate near park',
        address: '44 MG Road',
        area: 'Labbipet',
        priority: 'High',
      },
      citizenOne
    );
    expect(created.requestId).toBeTruthy();

    // Another citizen cannot cancel citizenOne's request
    await expect(
      executeTool('cancel_my_request', { requestId: created.requestId }, citizenTwo)
    ).rejects.toThrow(/only cancel your own/i);

    // Admin assigns workerOne
    const assigned = await executeTool(
      'assign_worker',
      {
        requestId: created.requestId,
        workerIdentifier: workerOne.workerId,
      },
      adminUser
    );
    expect(assigned.assignmentId).toBeTruthy();
    expect(assigned.workerId).toBe(workerOne.workerId);

    // workerTwo cannot accept workerOne's assignment
    await expect(
      executeTool('accept_task', { requestId: created.requestId }, workerUserTwo)
    ).rejects.toThrow(/not assigned to you/i);
  });

  test('executeTool completes full Citizen -> Admin -> Worker -> Collection lifecycle', async () => {
    const reqCreated = await executeTool(
      'create_waste_request',
      {
        wasteCategory: 'Organic',
        description: 'Compostable market waste pickup',
        address: '10 Market St',
        area: 'Labbipet',
        priority: 'Medium',
      },
      citizenOne
    );

    await executeTool(
      'assign_worker',
      { requestId: reqCreated.requestId, workerIdentifier: 'WRK8001' },
      adminUser
    );

    const accepted = await executeTool(
      'accept_task',
      { requestId: reqCreated.requestId },
      workerUserOne
    );
    expect(accepted.status).toBe('Accepted');

    const started = await executeTool(
      'start_collection',
      { requestId: reqCreated.requestId },
      workerUserOne
    );
    expect(started.status).toBe('In Progress');

    const completed = await executeTool(
      'complete_collection',
      {
        requestId: reqCreated.requestId,
        collectedWeight: 18.5,
        disposalMethod: 'Composting',
        binCode: 'VJA-BIN-8001',
        remarks: 'Collected cleanly via chatbot flow',
      },
      workerUserOne
    );
    expect(completed.collectionId).toBeTruthy();
    expect(completed.collectedWeight).toBe(18.5);

    const dbReq = await WasteRequest.findOne({ requestId: reqCreated.requestId }).lean();
    expect(dbReq.status).toBe('Completed');

    const dbCol = await Collection.findOne({ collectionId: completed.collectionId }).lean();
    expect(dbCol).toBeTruthy();
    expect(dbCol.collectedWeight).toBe(18.5);

    const citizenCols = await executeTool('get_my_collections', {}, citizenOne);
    expect(citizenCols.count).toBe(1);

    const simResult = await executeTool('simulate_bins', { maxDelta: 10 }, adminUser);
    expect(typeof simResult.updatedCount).toBe('number');
    expect(simResult.updatedCount).toBeGreaterThanOrEqual(0);

    const readRes = await executeTool('mark_all_notifications_read', {}, citizenOne);
    expect(readRes.modifiedCount).toBeGreaterThanOrEqual(1);
  });
});
