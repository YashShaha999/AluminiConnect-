import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { connectDB, disconnectDB } from '../config/db.js';
import { setupTestFixtures } from './testFixtures.js';
import { createApp } from '../app.js';
import { Job } from '../models/Job.js';
import { Event } from '../models/Event.js';
import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { bootstrapAdminFromEnv } from '../services/adminBootstrap.js';
import {
  checkOtpThrottle,
  clearFailedLogins,
  clearRateLimits,
  escapeRegExp,
  isLoginBlocked,
  isSafeHttpUrl,
  makeInitials,
  recordFailedLogin,
  sanitizeMongoOperators,
} from '../utils/security.js';

const QA_MONGO_URI = process.env.QA_MONGODB_URI || 'mongodb://127.0.0.1:27017/aluminiconnect_qa_test';

let server;
let baseUrl;

async function reqApi(path, { method = 'GET', token = null, body = null, rawBody = null, headers: extra = {} } = {}) {
  const headers = { 'Content-Type': 'application/json', ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: rawBody !== null ? rawBody : body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Plain text / CSV / empty
  }
  return { status: res.status, data, headers: res.headers };
}

before(async () => {
  await connectDB(QA_MONGO_URI);
  await mongoose.connection.dropDatabase();
  await setupTestFixtures();
  clearRateLimits();

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  clearRateLimits();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

test('Unit: security helpers, URL sanitizer, NoSQL stripper, initials, and JWT signing', () => {
  assert.equal(escapeRegExp('C++ (v20) [test]?'), 'C\\+\\+ \\(v20\\) \\[test\\]\\?');
  const literalRx = new RegExp(escapeRegExp('C++'), 'i');
  assert.equal(literalRx.test('Modern C++ Systems'), true);

  assert.equal(makeInitials('Alex Johnson'), 'AJ');
  assert.equal(makeInitials('Raja'), 'RA');
  assert.equal(makeInitials('   '), 'AC');

  assert.equal(isSafeHttpUrl(''), true);
  assert.equal(isSafeHttpUrl('https://linkedin.com/in/alex'), true);
  assert.equal(isSafeHttpUrl('http://localhost:5173'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);

  const sanitized = sanitizeMongoOperators({
    email: 'a@b.com',
    $ne: 'evil',
    nested: { $gt: '', ok: 1, 'bad.key': 2 },
    arr: [{ $where: '1==1', safe: true }],
  });
  assert.deepEqual(sanitized, {
    email: 'a@b.com',
    nested: { ok: 1 },
    arr: [{ safe: true }],
  });

  const token = signToken({ _id: '12345', role: 'student', email: 's@test.edu' });
  const decoded = jwt.decode(token);
  assert.equal(decoded.sub, '12345');
  assert.equal(decoded.role, 'student');
  assert.equal(decoded.passwordHash, undefined);

  clearRateLimits();
  const id = 'unit-rate-user@test.edu';
  for (let i = 0; i < 4; i += 1) {
    recordFailedLogin(id);
    assert.equal(isLoginBlocked(id), false);
  }
  recordFailedLogin(id);
  assert.equal(isLoginBlocked(id), true);
  clearFailedLogins(id);
  assert.equal(isLoginBlocked(id), false);

  for (let i = 0; i < 5; i += 1) {
    assert.equal(checkOtpThrottle('otp@test.edu'), false);
  }
  assert.equal(checkOtpThrottle('otp@test.edu'), true);
  clearRateLimits();
});

test('Smoke & Sanity: health, public stats, 404 route, malformed JSON, invalid ObjectId', async () => {
  const health = await reqApi('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database, 'mongodb-connected');
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');

  const pub = await reqApi('/api/users/public-stats');
  assert.equal(pub.status, 200);
  assert.ok(pub.data.stats.students >= 1);

  const aiHealth = await reqApi('/api/ai/health');
  assert.equal(aiHealth.status, 200);

  const demoRes = await reqApi('/api/auth/demo-accounts');
  assert.equal(demoRes.status, 200);
  assert.deepEqual(
    demoRes.data.accounts.map((a) => a.role),
    ['student', 'alumni', 'admin']
  );

  const missingRoute = await reqApi('/api/does-not-exist');
  assert.equal(missingRoute.status, 404);

  const badJson = await reqApi('/api/auth/login', {
    method: 'POST',
    rawBody: '{"email": "broken',
  });
  assert.equal(badJson.status, 400);

  const stuLogin = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' },
  });
  assert.equal(stuLogin.status, 200);

  const badObjId = await reqApi('/api/users/not-a-valid-object-id', { token: stuLogin.data.token });
  assert.equal(badObjId.status, 404);
});

test('Functional Login Matrix: valid email/rollNo, wrong password, empty fields, long password, injection, brute-force throttle', async () => {
  clearRateLimits();

  // 1) Correct email + password
  const okEmail = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' },
  });
  assert.equal(okEmail.status, 200);
  assert.ok(okEmail.data.token);

  // 2) Correct Roll Number + password (case-insensitive)
  const okRoll = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: '22cse1042', password: 'Demo@123' },
  });
  assert.equal(okRoll.status, 200);
  assert.equal(okRoll.data.user.rollNumber, '22CSE1042');

  // 3) Empty username/identifier
  const emptyUser = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: '', password: 'Demo@123' },
  });
  assert.equal(emptyUser.status, 400);

  // 4) Empty password
  const emptyPass = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: '' },
  });
  assert.equal(emptyPass.status, 400);

  // 5) Very long password (5,000 chars) -> clean bounded 400 error
  const longPass = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: 'A'.repeat(5000) },
  });
  assert.equal(longPass.status, 400);

  // 6) SQL injection attempt -> no unauthorized access
  const sqli = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: "' OR 1=1 --", password: "' OR '1'='1" },
  });
  assert.equal(sqli.status, 401);

  // 7) NoSQL operator injection payload -> blocked cleanly
  const nosqli = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: { $ne: null }, password: { $gt: '' } },
  });
  assert.equal(nosqli.status, 400);

  // 8) Wrong password + brute-force multiple login attempts -> 429 security lockout
  const victimEmail = 'priya.patel@student.alumini.edu';
  for (let i = 0; i < 5; i += 1) {
    const failRes = await reqApi('/api/auth/login', {
      method: 'POST',
      body: { email: victimEmail, password: `WrongPass${i}` },
    });
    assert.equal(failRes.status, 401);
  }
  const throttled = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: victimEmail, password: 'Demo@123' },
  });
  assert.equal(throttled.status, 429);

  // OTP send throttling
  clearRateLimits();
  for (let i = 0; i < 5; i += 1) {
    const otpOk = await reqApi('/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'spam.target@gmail.com' },
    });
    assert.equal(otpOk.status, 200);
  }
  const otpBlocked = await reqApi('/api/auth/send-otp', {
    method: 'POST',
    body: { email: 'spam.target@gmail.com' },
  });
  assert.equal(otpBlocked.status, 429);
  clearRateLimits();
});

test('Security & Penetration: RBAC, IDOR, mass assignment, NoSQL query injection, regex ReDoS, XSS links, data leaks', async () => {
  const [stuRes, sarahRes, rahulRes, adminRes] = await Promise.all([
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'rahul.verma@alumni.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'admin@alumini.edu', password: 'Demo@123' } }),
  ]);

  const stuToken = stuRes.data.token;
  const sarahToken = sarahRes.data.token;
  const rahulToken = rahulRes.data.token;
  const adminToken = adminRes.data.token;

  // 1) Missing or forged JWT -> 401
  assert.equal((await reqApi('/api/auth/me')).status, 401);
  assert.equal((await reqApi('/api/auth/me', { token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.invalid' })).status, 401);

  // 2) Mass assignment on /users/me cannot elevate role or verificationStatus
  const massAssignMe = await reqApi('/api/users/me', {
    method: 'PATCH',
    token: stuToken,
    body: { role: 'admin', verificationStatus: 'verified', isActive: false, bio: 'Updated bio' },
  });
  assert.equal(massAssignMe.status, 200);
  assert.equal(massAssignMe.data.user.role, 'student');
  assert.equal(massAssignMe.data.user.isActive, true);
  assert.equal(massAssignMe.data.user.passwordHash, undefined);

  // 3) XSS link validation on profile & job application resumeUrl
  const badUrlProfile = await reqApi('/api/users/me', {
    method: 'PATCH',
    token: stuToken,
    body: { linkedinUrl: 'javascript:alert(document.cookie)' },
  });
  assert.equal(badUrlProfile.status, 400);

  // 4) NoSQL query operator injection on /users/directory & /jobs
  const dirInject = await reqApi('/api/users/directory?role[$ne]=student', { token: stuToken });
  assert.equal(dirInject.status, 200);
  assert.ok(!dirInject.data.users.some((u) => u.role === 'admin'));

  const archivedJob = await Job.create({
    postedBy: sarahRes.data.user.id,
    title: 'Archived Secret Role',
    company: 'Hidden',
    location: 'Remote',
    compensation: '10 LPA',
    description: 'Should not appear',
    status: 'archived',
  });
  const jobInject = await reqApi('/api/jobs?status[$ne]=open', { token: stuToken });
  assert.equal(jobInject.status, 200);
  assert.ok(!jobInject.data.jobs.some((j) => j.id === String(archivedJob._id)));

  // 5) Regex special characters & ReDoS payloads ("C++", "((([") never crash with 500
  for (const q of ['C++', '((([[[invalid', '^(a+)+$']) {
    const enc = encodeURIComponent(q);
    assert.equal((await reqApi(`/api/users/directory?search=${enc}&skill=${enc}`, { token: stuToken })).status, 200);
    assert.equal((await reqApi(`/api/jobs?search=${enc}`, { token: stuToken })).status, 200);
    assert.equal((await reqApi(`/api/admin/users?search=${enc}`, { token: adminToken })).status, 200);
    assert.equal((await reqApi(`/api/admin/registry?search=${enc}`, { token: adminToken })).status, 200);
  }

  // 6) Horizontal IDOR checks between Alumni Sarah & Alumni Rahul
  const sarahJob = await reqApi('/api/jobs', {
    method: 'POST',
    token: sarahToken,
    body: {
      title: 'Sarah Exclusive Job',
      company: 'Google',
      location: 'Remote',
      compensation: '20 LPA',
      description: 'IDOR protection test',
    },
  });
  assert.equal(sarahJob.status, 201);
  const sJobId = sarahJob.data.job.id;

  // XSS resumeUrl blocked
  const badResumeApp = await reqApi(`/api/jobs/${sJobId}/apply`, {
    method: 'POST',
    token: stuToken,
    body: { resumeUrl: 'javascript:alert(1)' },
  });
  assert.equal(badResumeApp.status, 400);

  // Rahul cannot view applicants, edit, or delete Sarah's job
  assert.equal((await reqApi(`/api/jobs/${sJobId}/applications`, { token: rahulToken })).status, 403);
  assert.equal((await reqApi(`/api/jobs/${sJobId}`, { method: 'PATCH', token: rahulToken, body: { title: 'Hacked' } })).status, 403);
  assert.equal((await reqApi(`/api/jobs/${sJobId}`, { method: 'DELETE', token: rahulToken })).status, 403);

  // Student cannot accept mentorship; Rahul cannot accept Sarah's mentorship
  const sarahMentList = await reqApi('/api/mentorship', { token: sarahToken });
  const pendingMent = sarahMentList.data.mentorships.find((m) => m.status === 'pending');
  assert.ok(pendingMent);
  assert.equal((await reqApi(`/api/mentorship/${pendingMent.id}`, { method: 'PATCH', token: stuToken, body: { status: 'accepted' } })).status, 403);
  assert.equal((await reqApi(`/api/mentorship/${pendingMent.id}`, { method: 'PATCH', token: rahulToken, body: { status: 'accepted' } })).status, 403);

  // 7) No passwordHash leaked anywhere in user/admin listings
  const adminUsers = await reqApi('/api/admin/users', { token: adminToken });
  assert.equal(adminUsers.status, 200);
  assert.ok(adminUsers.data.users.every((u) => u.passwordHash === undefined));
});

test('Performance, Stress & Concurrency: 40 parallel reads + atomic 1-seat event RSVP race check', async () => {
  const [adminRes, stu1Res, stu2Res, stu3Res, alum1Res, alum2Res] = await Promise.all([
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'admin@alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'priya.patel@student.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'rohan.verma@student.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'rahul.verma@alumni.alumini.edu', password: 'Demo@123' } }),
  ]);

  const tokens = [stu1Res.data.token, stu2Res.data.token, stu3Res.data.token, alum1Res.data.token, alum2Res.data.token];

  // 1) Load/Performance burst: 40 concurrent API reads
  const endpoints = ['/api/users/directory', '/api/jobs', '/api/events', '/api/donations/campaigns'];
  const t0 = Date.now();
  const burst = await Promise.all(
    Array.from({ length: 40 }, (_, i) => reqApi(endpoints[i % endpoints.length], { token: stu1Res.data.token }))
  );
  const elapsedMs = Date.now() - t0;
  assert.ok(burst.every((r) => r.status === 200));
  assert.ok(elapsedMs < 8000, `40 concurrent reads took too long: ${elapsedMs}ms`);

  // 2) Concurrency race check: 5 users race for a 1-seat workshop simultaneously
  const singleSeatEv = await reqApi('/api/events', {
    method: 'POST',
    token: adminRes.data.token,
    body: {
      title: '1-Seat Concurrency Test Event',
      category: 'Workshop',
      description: 'Tests atomic capacity locking',
      eventDate: '2027-03-01',
      location: 'Lab 1',
      capacity: 1,
    },
  });
  assert.equal(singleSeatEv.status, 201);
  const evId = singleSeatEv.data.event.id;

  const rsvpResults = await Promise.all(
    tokens.map((tok) =>
      reqApi(`/api/events/${evId}/rsvp`, {
        method: 'POST',
        token: tok,
        body: { status: 'going' },
      })
    )
  );
  const succeeded = rsvpResults.filter((r) => r.status === 200);
  const rejected = rsvpResults.filter((r) => r.status === 400);
  assert.equal(succeeded.length, 1);
  assert.equal(rejected.length, 4);

  const dbEv = await Event.findById(evId);
  assert.equal(dbEv.rsvps.filter((r) => r.status === 'going').length, 1);
});

test('Volume Testing: bulk 150 institutional records import, search, and CSV export', async () => {
  const adminRes = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@alumini.edu', password: 'Demo@123' },
  });
  const adminToken = adminRes.data.token;

  const csvRows = ['rollNumber,name,email,department,graduationYear,recordType'];
  for (let i = 1; i <= 150; i += 1) {
    csvRows.push(`24VOL${String(i).padStart(4, '0')},Volume User ${i},vol${i}@alumini.edu,Computer Science & Engineering,2028,student`);
  }

  const t0 = Date.now();
  const bulkRes = await reqApi('/api/admin/registry', {
    method: 'POST',
    token: adminToken,
    body: { csvText: csvRows.join('\n') },
  });
  assert.equal(bulkRes.status, 201);
  assert.equal(bulkRes.data.imported, 150);

  const searchRes = await reqApi('/api/admin/registry?search=24VOL0142', { token: adminToken });
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.records.length, 1);
  assert.equal(searchRes.data.records[0].name, 'Volume User 142');
  assert.ok(Date.now() - t0 < 5000);

  const csvUsers = await reqApi('/api/admin/export/csv?type=users', { token: adminToken });
  assert.equal(csvUsers.status, 200);
  assert.ok(String(csvUsers.data).includes('Alex Johnson'));
});

test('Recovery & Fault Tolerance: backend gracefully falls back when Python AI microservice is unreachable', async () => {
  const prevAiUrl = process.env.AI_SERVICE_URL;
  process.env.AI_SERVICE_URL = 'http://127.0.0.1:59999';

  try {
    const [stuRes, adminRes] = await Promise.all([
      reqApi('/api/auth/login', { method: 'POST', body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' } }),
      reqApi('/api/auth/login', { method: 'POST', body: { email: 'admin@alumini.edu', password: 'Demo@123' } }),
    ]);

    const aiHealth = await reqApi('/api/ai/health');
    assert.equal(aiHealth.status, 200);
    assert.equal(aiHealth.data.connected, false);
    assert.equal(aiHealth.data.status, 'fallback');

    const chatFallback = await reqApi('/api/ai/chat', {
      method: 'POST',
      token: stuRes.data.token,
      body: { message: 'Recommend mentors for AWS' },
    });
    assert.equal(chatFallback.status, 200);
    assert.equal(chatFallback.data.engine, 'node-fallback');
    assert.ok(chatFallback.data.reply.length > 5);

    const mentRecFallback = await reqApi('/api/mentorship/recommendations', { token: stuRes.data.token });
    assert.equal(mentRecFallback.status, 200);
    assert.equal(mentRecFallback.data.aiEngine, 'node-fallback');

    const predFallback = await reqApi('/api/admin/predictive-analytics', { token: adminRes.data.token });
    assert.equal(predFallback.status, 200);
    assert.equal(predFallback.data.engine, 'node-fallback');
  } finally {
    if (prevAiUrl === undefined) {
      delete process.env.AI_SERVICE_URL;
    } else {
      process.env.AI_SERVICE_URL = prevAiUrl;
    }
  }
});

test('Day-2 Admin Governance & Day-0 Bootstrap/One-Time Setup Lifecycle', async () => {
  const [stuRes, alumRes, adminRes] = await Promise.all([
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' } }),
    reqApi('/api/auth/login', { method: 'POST', body: { email: 'admin@alumini.edu', password: 'Demo@123' } }),
  ]);
  const stuToken = stuRes.data.token;
  const alumToken = alumRes.data.token;
  const adminToken = adminRes.data.token;
  const adminId = adminRes.data.user.id;
  const alumId = alumRes.data.user.id;

  // 1) Non-admins cannot provision admins or change user roles
  const stuProvision = await reqApi('/api/admin/admins', {
    method: 'POST',
    token: stuToken,
    body: { name: 'Rogue Admin', email: 'rogue@alumini.edu', password: 'Password123' },
  });
  assert.equal(stuProvision.status, 403);

  const alumPromote = await reqApi(`/api/admin/users/${alumId}/role`, {
    method: 'PATCH',
    token: alumToken,
    body: { role: 'admin' },
  });
  assert.equal(alumPromote.status, 403);

  // 2) Existing admin provisions a secondary admin + duplicate conflict check
  const newAdminRes = await reqApi('/api/admin/admins', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Second Admin',
      email: 'second.admin@alumini.edu',
      password: 'Password123',
      department: 'Alumni Cell',
      jobTitle: 'Co-Admin',
    },
  });
  assert.equal(newAdminRes.status, 201);
  assert.equal(newAdminRes.data.user.role, 'admin');
  assert.equal(newAdminRes.data.user.verificationStatus, 'verified');

  const dupAdminRes = await reqApi('/api/admin/admins', {
    method: 'POST',
    token: adminToken,
    body: { name: 'Duplicate Admin', email: 'second.admin@alumini.edu', password: 'Password123' },
  });
  assert.equal(dupAdminRes.status, 409);

  // 3) Pending user cannot be promoted to admin; verified user can be promoted and demoted
  const pendingUser = await User.create({
    name: 'Pending Candidate',
    email: 'pending.candidate@alumini.edu',
    passwordHash: 'placeholder-hash',
    role: 'alumni',
    avatarInitials: 'PC',
    verificationStatus: 'pending',
    emailVerified: true,
    isActive: true,
  });

  const promotePending = await reqApi(`/api/admin/users/${pendingUser._id}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'admin' },
  });
  assert.equal(promotePending.status, 400);

  const promoteAlum = await reqApi(`/api/admin/users/${alumId}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'admin' },
  });
  assert.equal(promoteAlum.status, 200);
  assert.equal(promoteAlum.data.user.role, 'admin');

  const promotedLogin = await reqApi('/api/auth/login', {
    method: 'POST',
    body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' },
  });
  assert.equal(promotedLogin.status, 200);
  const promotedUsersCheck = await reqApi('/api/admin/users', { token: promotedLogin.data.token });
  assert.equal(promotedUsersCheck.status, 200);

  const selfDemote = await reqApi(`/api/admin/users/${adminId}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'alumni' },
  });
  assert.equal(selfDemote.status, 400);

  const selfDeactivate = await reqApi(`/api/admin/users/${adminId}/verify`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(selfDeactivate.status, 400);

  const demoteAlum = await reqApi(`/api/admin/users/${alumId}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'alumni' },
  });
  assert.equal(demoteAlum.status, 200);
  assert.equal(demoteAlum.data.user.role, 'alumni');

  // 4) Setup endpoint stays locked while active admins exist
  const statusLocked = await reqApi('/api/auth/setup-status');
  assert.equal(statusLocked.status, 200);
  assert.equal(statusLocked.data.needsSetup, false);

  const lockedSetup = await reqApi('/api/auth/setup', {
    method: 'POST',
    body: { name: 'Attacker Admin', email: 'attacker@alumini.edu', password: 'Password123' },
  });
  assert.equal(lockedSetup.status, 403);

  // 5) Day-0 zero-admin setup and env bootstrap lifecycle
  const savedEnv = {
    BOOTSTRAP_ADMIN_EMAIL: process.env.BOOTSTRAP_ADMIN_EMAIL,
    BOOTSTRAP_ADMIN_PASSWORD: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    BOOTSTRAP_ADMIN_NAME: process.env.BOOTSTRAP_ADMIN_NAME,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_NAME: process.env.ADMIN_NAME,
  };

  try {
    await User.deleteMany({ role: 'admin' });
    delete process.env.BOOTSTRAP_ADMIN_EMAIL;
    delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
    delete process.env.BOOTSTRAP_ADMIN_NAME;
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_NAME;

    const noEnvBoot = await bootstrapAdminFromEnv();
    assert.equal(noEnvBoot.bootstrapped, false);

    const statusOpen = await reqApi('/api/auth/setup-status');
    assert.equal(statusOpen.status, 200);
    assert.equal(statusOpen.data.needsSetup, true);

    const weakSetup = await reqApi('/api/auth/setup', {
      method: 'POST',
      body: { name: 'Founding Admin', email: 'founder@alumini.edu', password: '123' },
    });
    assert.equal(weakSetup.status, 400);

    const firstSetup = await reqApi('/api/auth/setup', {
      method: 'POST',
      body: { name: 'Founding Admin', email: 'founder@alumini.edu', password: 'Setup@12345' },
    });
    assert.equal(firstSetup.status, 201);
    assert.equal(firstSetup.data.user.role, 'admin');
    assert.ok(firstSetup.data.token);

    const statusRelocked = await reqApi('/api/auth/setup-status');
    assert.equal(statusRelocked.data.needsSetup, false);

    const secondSetup = await reqApi('/api/auth/setup', {
      method: 'POST',
      body: { name: 'Second Founder', email: 'founder2@alumini.edu', password: 'Setup@12345' },
    });
    assert.equal(secondSetup.status, 403);

    // Env bootstrap test on empty-admin database
    await User.deleteMany({ role: 'admin' });
    process.env.BOOTSTRAP_ADMIN_EMAIL = 'boot.admin@alumini.edu';
    process.env.BOOTSTRAP_ADMIN_PASSWORD = 'Boot@12345';
    process.env.BOOTSTRAP_ADMIN_NAME = 'Bootstrap Admin';

    const firstBoot = await bootstrapAdminFromEnv();
    assert.equal(firstBoot.bootstrapped, true);
    assert.equal(firstBoot.email, 'boot.admin@alumini.edu');

    const secondBoot = await bootstrapAdminFromEnv();
    assert.equal(secondBoot.bootstrapped, false);

    const bootLogin = await reqApi('/api/auth/login', {
      method: 'POST',
      body: { email: 'boot.admin@alumini.edu', password: 'Boot@12345' },
    });
    assert.equal(bootLogin.status, 200);
    assert.equal(bootLogin.data.user.role, 'admin');
  } finally {
    await User.deleteMany({ _id: pendingUser._id });
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  }
});

test('Production readiness: root info route, CORS_ORIGIN enforcement, and OTP preview toggle', async () => {
  const rootRes = await reqApi('/');
  assert.equal(rootRes.status, 200);
  assert.equal(rootRes.data.status, 'ok');
  assert.equal(rootRes.data.health, '/api/health');

  const savedEnv = {
    CORS_ORIGIN: process.env.CORS_ORIGIN,
    NODE_ENV: process.env.NODE_ENV,
    ALLOW_DEV_OTP_PREVIEW: process.env.ALLOW_DEV_OTP_PREVIEW,
  };

  let corsServer;
  try {
    process.env.CORS_ORIGIN = 'https://portal.example.edu';
    const corsApp = createApp();
    await new Promise((resolve) => {
      corsServer = corsApp.listen(0, '127.0.0.1', resolve);
    });
    const corsUrl = `http://127.0.0.1:${corsServer.address().port}`;

    const allowedRes = await fetch(`${corsUrl}/api/health`, {
      headers: { Origin: 'https://portal.example.edu' },
    });
    assert.equal(allowedRes.status, 200);
    assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'https://portal.example.edu');

    const deniedRes = await fetch(`${corsUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(deniedRes.status, 403);

    process.env.NODE_ENV = 'production';
    delete process.env.ALLOW_DEV_OTP_PREVIEW;
    const prodOtpHidden = await reqApi('/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'prod.hidden@alumini.edu' },
    });
    assert.equal(prodOtpHidden.status, 200);
    assert.equal(prodOtpHidden.data.devOtpPreview, undefined);

    process.env.ALLOW_DEV_OTP_PREVIEW = 'true';
    const prodOtpShown = await reqApi('/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'prod.preview@alumini.edu' },
    });
    assert.equal(prodOtpShown.status, 200);
    assert.ok(prodOtpShown.data.devOtpPreview);
  } finally {
    if (corsServer) {
      await new Promise((resolve) => corsServer.close(resolve));
    }
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  }
});
