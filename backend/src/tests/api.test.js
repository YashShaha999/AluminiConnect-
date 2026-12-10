import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { setupTestFixtures } from './testFixtures.js';
import { createApp } from '../app.js';
import { Notification, NOTIFICATION_TTL_SECONDS } from '../models/Notification.js';
import { Job } from '../models/Job.js';
import { User } from '../models/User.js';
import { InstitutionalRecord } from '../models/InstitutionalRecord.js';

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/aluminiconnect_test';

let server;
let baseUrl;

async function api(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // plain text / CSV
  }
  return { status: res.status, data };
}

before(async () => {
  await connectDB(TEST_MONGO_URI);
  await mongoose.connection.dropDatabase();
  await setupTestFixtures();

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
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

test('GET /api/health reports mongodb-connected', async () => {
  const res = await api('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.database, 'mongodb-connected');
});

test('Email+Password OTP registration verifies without admin, while College ID Card requires admin approval', async () => {
  const email = 'new.alum@alumni.alumini.edu';
  const otpRes = await api('/api/auth/send-otp', {
    method: 'POST',
    body: { email },
  });
  assert.equal(otpRes.status, 200);
  assert.ok(otpRes.data.devOtpPreview);

  // 1) Email + OTP + Password (even for an email not in preloaded InstitutionalRecord) verifies immediately with NO admin approval needed
  const regRes = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Maya Rao',
      email,
      password: 'Password123',
      role: 'alumni',
      otpCode: otpRes.data.devOtpPreview,
      company: 'Atlassian',
      jobTitle: 'Staff Engineer',
      skills: ['React', 'TypeScript', 'AWS'],
    },
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.data.pendingApproval, false);
  assert.equal(regRes.data.autoVerified, true);
  assert.equal(regRes.data.user.verificationStatus, 'verified');
  assert.equal(regRes.data.user.verificationMethod, 'email_otp');
  assert.ok(regRes.data.token);

  const instantLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email, password: 'Password123' },
  });
  assert.equal(instantLogin.status, 200);
  assert.ok(instantLogin.data.token);

  // 2) College ID Card signup without email requires Institute Admin approval before login
  const sampleProof =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const idReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Karan Patel',
      password: 'Password123',
      role: 'alumni',
      rollNumber: '20MECH011',
      idProofImage: sampleProof,
    },
  });
  assert.equal(idReg.status, 201);
  assert.equal(idReg.data.pendingApproval, true);

  const blockedLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: '20MECH011', password: 'Password123' },
  });
  assert.equal(blockedLogin.status, 403);

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@alumini.edu', password: 'Demo@123' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  const verifyRes = await api(`/api/admin/users/${idReg.data.user.id}/verify`, {
    method: 'PATCH',
    token: adminToken,
    body: { verificationStatus: 'verified' },
  });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.data.user.verificationStatus, 'verified');

  const approvedLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: '20MECH011', password: 'Password123' },
  });
  assert.equal(approvedLogin.status, 200);
  assert.ok(approvedLogin.data.token);

  // Recruiter role is rejected from self-registration
  const recruiterOtp = await api('/api/auth/send-otp', {
    method: 'POST',
    body: { email: 'recruiter@company.com' },
  });
  const recruiterReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Blocked Recruiter',
      email: 'recruiter@company.com',
      password: 'Password123',
      role: 'recruiter',
      otpCode: recruiterOtp.data.devOtpPreview,
    },
  });
  assert.equal(recruiterReg.status, 400);
});

test('RBAC blocks student from posting jobs and admin endpoints', async () => {
  const stuLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' },
  });
  assert.equal(stuLogin.status, 200);
  const stuToken = stuLogin.data.token;

  const postJobRes = await api('/api/jobs', {
    method: 'POST',
    token: stuToken,
    body: {
      title: 'Unauthorized Job',
      company: 'Test',
      location: 'Remote',
      compensation: '10 LPA',
      description: 'Should fail',
    },
  });
  assert.equal(postJobRes.status, 403);

  const adminRes = await api('/api/admin/overview', { token: stuToken });
  assert.equal(adminRes.status, 403);
});

test('Jobs, applications, mentorship AI match, events, donations, messaging, and admin reports', async () => {
  const stuLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' },
  });
  const alumLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' },
  });
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@alumini.edu', password: 'Demo@123' },
  });

  const stuToken = stuLogin.data.token;
  const alumToken = alumLogin.data.token;
  const adminToken = adminLogin.data.token;

  // Alumni posts a new job
  const createdJob = await api('/api/jobs', {
    method: 'POST',
    token: alumToken,
    body: {
      title: 'Cloud Security Intern',
      company: 'Google',
      location: 'Bengaluru',
      workMode: 'Hybrid',
      jobType: 'Internship',
      compensation: '₹70,000 / month',
      description: 'Automate IAM checks and Kubernetes policies.',
      requiredSkills: ['Kubernetes', 'Docker', 'Python'],
      isReferral: true,
    },
  });
  assert.equal(createdJob.status, 201);
  const jobId = createdJob.data.job.id;

  // Student applies
  const applyRes = await api(`/api/jobs/${jobId}/apply`, {
    method: 'POST',
    token: stuToken,
    body: { coverNote: 'Built Docker and Python microservices' },
  });
  assert.equal(applyRes.status, 201);
  const appId = applyRes.data.application.id;

  // Alumni reviews AI-ranked applicants and shortlists
  const rankedApps = await api(`/api/jobs/${jobId}/applications`, { token: alumToken });
  assert.equal(rankedApps.status, 200);
  assert.equal(rankedApps.data.applications.length, 1);

  const updateApp = await api(`/api/jobs/applications/${appId}`, {
    method: 'PATCH',
    token: alumToken,
    body: { status: 'shortlisted', reviewerNotes: 'Strong fit!' },
  });
  assert.equal(updateApp.status, 200);
  assert.equal(updateApp.data.application.status, 'shortlisted');

  // Mentorship recommendations & mentor notes / meetingLink update
  const adminMentRes = await api('/api/mentorship', { token: adminToken });
  assert.equal(adminMentRes.status, 403);

  const recRes = await api('/api/mentorship/recommendations', { token: stuToken });
  assert.equal(recRes.status, 200);
  assert.ok(recRes.data.recommendations.length >= 4);

  const mentList = await api('/api/mentorship', { token: alumToken });
  assert.equal(mentList.status, 200);
  const sarahPending = mentList.data.mentorships.find((m) => m.status === 'pending');
  assert.ok(sarahPending);

  const badLink = await api(`/api/mentorship/${sarahPending.id}`, {
    method: 'PATCH',
    token: alumToken,
    body: { meetingLink: 'javascript:alert(1)' },
  });
  assert.equal(badLink.status, 400);

  const mentUpdate = await api(`/api/mentorship/${sarahPending.id}`, {
    method: 'PATCH',
    token: alumToken,
    body: {
      status: 'accepted',
      mentorNotes: 'Bring your cloud architecture project diagram.',
      meetingLink: 'https://meet.google.com/abc-defg-hij',
    },
  });
  assert.equal(mentUpdate.status, 200);
  assert.equal(mentUpdate.data.mentorship.status, 'accepted');
  assert.equal(mentUpdate.data.mentorship.meetingLink, 'https://meet.google.com/abc-defg-hij');

  // Events RSVP
  const eventsRes = await api('/api/events', { token: stuToken });
  assert.equal(eventsRes.status, 200);
  const targetEvent = eventsRes.data.events[2];
  const rsvpRes = await api(`/api/events/${targetEvent.id}/rsvp`, {
    method: 'POST',
    token: stuToken,
    body: { status: 'going' },
  });
  assert.equal(rsvpRes.status, 200);
  assert.equal(rsvpRes.data.myRsvpStatus, 'going');

  // Donations
  const campRes = await api('/api/donations/campaigns', { token: alumToken });
  assert.equal(campRes.status, 200);
  const donateRes = await api('/api/donations/contribute', {
    method: 'POST',
    token: alumToken,
    body: { campaignId: campRes.data.campaigns[0].id, amount: 5000, message: 'Keep growing!' },
  });
  assert.equal(donateRes.status, 201);
  assert.ok(donateRes.data.donation.receiptCode.startsWith('AC-RCPT-'));

  // Direct messaging & curated contacts
  const msgRes = await api(`/api/messages/${alumLogin.data.user.id}`, {
    method: 'POST',
    token: stuToken,
    body: { content: 'Thank you for posting the Cloud Security role!' },
  });
  assert.equal(msgRes.status, 201);

  const convRes = await api('/api/messages/conversations', { token: stuToken });
  assert.equal(convRes.status, 200);
  const contactEmails = (convRes.data.contacts || []).map((c) => c.email || c.name);
  // Unconnected students like Priya/Rohan should not clutter curated connections
  assert.ok(!contactEmails.includes('Priya Patel'));
  assert.ok(convRes.data.contacts.some((c) => c.connectionReason === 'Active Mentor'));

  const delConvRes = await api(`/api/messages/${alumLogin.data.user.id}`, {
    method: 'DELETE',
    token: stuToken,
  });
  assert.equal(delConvRes.status, 200);
  assert.equal(delConvRes.data.deleted, true);

  const afterDelThread = await api(`/api/messages/${alumLogin.data.user.id}`, { token: stuToken });
  assert.equal(afterDelThread.status, 200);
  assert.equal(afterDelThread.data.messages.length, 0);

  // Admin predictive analytics & CSV export
  const predRes = await api('/api/admin/predictive-analytics', { token: adminToken });
  assert.equal(predRes.status, 200);
  assert.ok(predRes.data.predictions.length >= 5);

  const csvRes = await api('/api/admin/export/csv?type=donations', { token: adminToken });
  assert.equal(csvRes.status, 200);
  assert.ok(String(csvRes.data).includes('ReceiptCode'));

  // AI Chatbot
  const chatRes = await api('/api/ai/chat', {
    method: 'POST',
    token: stuToken,
    body: { message: 'Show open internships at Google' },
  });
  assert.equal(chatRes.status, 200);
  assert.ok(chatRes.data.reply.length > 10);
});

test('Profile preferences update and change password flow', async () => {
  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: 'Demo@123' },
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.data.token;

  const prefRes = await api('/api/users/me', {
    method: 'PATCH',
    token,
    body: {
      preferences: {
        emailNotifications: false,
        profileVisibility: 'alumni_and_admin',
        enableAiMatching: true,
      },
    },
  });
  assert.equal(prefRes.status, 200);
  assert.equal(prefRes.data.user.preferences.emailNotifications, false);
  assert.equal(prefRes.data.user.preferences.profileVisibility, 'alumni_and_admin');

  const badPw = await api('/api/auth/change-password', {
    method: 'POST',
    token,
    body: { currentPassword: 'WrongPassword', newPassword: 'NewDemo@123' },
  });
  assert.equal(badPw.status, 400);

  const okPw = await api('/api/auth/change-password', {
    method: 'POST',
    token,
    body: { currentPassword: 'Demo@123', newPassword: 'NewDemo@123' },
  });
  assert.equal(okPw.status, 200);

  const newLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex.johnson@student.alumini.edu', password: 'NewDemo@123' },
  });
  assert.equal(newLogin.status, 200);
});

test('Notifications auto-delete after 3 days via TTL index and cleanup', async () => {
  assert.equal(NOTIFICATION_TTL_SECONDS, 3 * 24 * 60 * 60);

  await Notification.syncIndexes();
  const indexes = await Notification.collection.indexes();
  const ttlIndex = indexes.find((idx) => idx.key?.createdAt === 1);
  assert.ok(ttlIndex);
  assert.equal(ttlIndex.expireAfterSeconds, NOTIFICATION_TTL_SECONDS);

  const sarah = await User.findOne({ email: 'sarah.jenkins@alumni.alumini.edu' });
  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' },
  });
  assert.equal(loginRes.status, 200);

  const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
  await Notification.collection.insertOne({
    userId: sarah._id,
    channel: 'in_app',
    title: 'Expired 4-Day Notification',
    body: 'Should be removed automatically',
    link: '/dashboard',
    isRead: false,
    createdAt: fourDaysAgo,
    updatedAt: fourDaysAgo,
  });

  const notifRes = await api('/api/notifications', { token: loginRes.data.token });
  assert.equal(notifRes.status, 200);
  assert.ok(!notifRes.data.notifications.some((n) => n.title === 'Expired 4-Day Notification'));

  const remainingExpired = await Notification.countDocuments({ title: 'Expired 4-Day Notification' });
  assert.equal(remainingExpired, 0);
});

test('Closed jobs remain visible for 24h and are removed from board after 24h', async () => {
  const alumLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' },
  });
  assert.equal(alumLogin.status, 200);
  const alumToken = alumLogin.data.token;

  const created = await api('/api/jobs', {
    method: 'POST',
    token: alumToken,
    body: {
      title: 'Temporary Closed Job',
      company: 'Google',
      location: 'Remote',
      workMode: 'Remote',
      jobType: 'Full-Time',
      compensation: '₹18 LPA',
      description: 'Testing 24-hour closed job retention.',
      requiredSkills: ['Node.js'],
    },
  });
  assert.equal(created.status, 201);
  const jobId = created.data.job.id;

  // Closing sets closedAt and keeps job visible on /api/jobs?status=all within 24h
  const closedRes = await api(`/api/jobs/${jobId}`, {
    method: 'PATCH',
    token: alumToken,
    body: { status: 'closed' },
  });
  assert.equal(closedRes.status, 200);
  assert.equal(closedRes.data.job.status, 'closed');
  assert.ok(closedRes.data.job.closedAt);

  const within24h = await api('/api/jobs?status=all', { token: alumToken });
  assert.equal(within24h.status, 200);
  assert.ok(within24h.data.jobs.some((j) => j.id === jobId));

  // Reopening clears closedAt
  const reopenRes = await api(`/api/jobs/${jobId}`, {
    method: 'PATCH',
    token: alumToken,
    body: { status: 'open' },
  });
  assert.equal(reopenRes.status, 200);
  assert.equal(reopenRes.data.job.closedAt, null);

  // Close again and backdate closedAt by 25 hours -> removed from board
  await api(`/api/jobs/${jobId}`, {
    method: 'PATCH',
    token: alumToken,
    body: { status: 'closed' },
  });
  const twentyFiveHoursAgo = new Date(Date.now() - 25 * 60 * 60 * 1000);
  await Job.updateOne({ _id: jobId }, { $set: { closedAt: twentyFiveHoursAgo } });

  const after24h = await api('/api/jobs?status=all', { token: alumToken });
  assert.equal(after24h.status, 200);
  assert.ok(!after24h.data.jobs.some((j) => j.id === jobId));
});

test('Admin can close funds, cap or allow overflow, and reconcile unpaid pledges', async () => {
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@alumini.edu', password: 'Demo@123' },
  });
  const alumLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' },
  });
  const adminToken = adminLogin.data.token;
  const alumToken = alumLogin.data.token;

  // Create a campaign capped at ₹10,000 (allowOverflow: false)
  const campCreate = await api('/api/donations/campaigns', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Hackathon Travel Micro-Grant',
      category: 'Student Welfare',
      description: 'Focused grant capped at goal.',
      goalAmount: 10000,
      allowOverflow: false,
      autoCloseOnGoal: true,
    },
  });
  assert.equal(campCreate.status, 201);
  const campaignId = campCreate.data.campaign.id;

  // Pledge (unpaid) ₹4,000 -> should NOT count toward raisedAmount yet
  const pledgeRes = await api('/api/donations/contribute', {
    method: 'POST',
    token: alumToken,
    body: { campaignId, amount: 4000, paymentMode: 'pledge', paymentReference: 'UPI-PENDING-1' },
  });
  assert.equal(pledgeRes.status, 201);
  assert.equal(pledgeRes.data.donation.paymentStatus, 'pending');
  const pledgeId = pledgeRes.data.donation.id;

  let listRes = await api('/api/donations/campaigns', { token: adminToken });
  let campStats = listRes.data.campaigns.find((c) => c.id === campaignId);
  assert.equal(campStats.raisedAmount, 0);
  assert.equal(campStats.pendingAmount, 4000);

  // Admin marks unpaid pledge as failed -> excluded from pending & raised
  const failRes = await api(`/api/donations/${pledgeId}/payment`, {
    method: 'PATCH',
    token: adminToken,
    body: { paymentStatus: 'failed', adminNotes: 'Payment did not settle' },
  });
  assert.equal(failRes.status, 200);
  assert.equal(failRes.data.donation.paymentStatus, 'failed');

  // Trying to contribute ₹12,000 when goal is ₹10,000 and allowOverflow is false -> rejected
  const overflowAttempt = await api('/api/donations/contribute', {
    method: 'POST',
    token: alumToken,
    body: { campaignId, amount: 12000 },
  });
  assert.equal(overflowAttempt.status, 400);

  // Admin enables overflow, contributes ₹12,000 -> succeeds and reports overflowAmount: 2000
  await api(`/api/donations/campaigns/${campaignId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { allowOverflow: true },
  });
  const paidRes = await api('/api/donations/contribute', {
    method: 'POST',
    token: alumToken,
    body: { campaignId, amount: 12000 },
  });
  assert.equal(paidRes.status, 201);

  listRes = await api('/api/donations/campaigns', { token: adminToken });
  campStats = listRes.data.campaigns.find((c) => c.id === campaignId);
  assert.equal(campStats.raisedAmount, 12000);
  assert.equal(campStats.overflowAmount, 2000);

  // Admin closes campaign -> further contributions blocked
  const closeRes = await api(`/api/donations/campaigns/${campaignId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'closed' },
  });
  assert.equal(closeRes.status, 200);
  assert.equal(closeRes.data.campaign.status, 'closed');

  const closedContrib = await api('/api/donations/contribute', {
    method: 'POST',
    token: alumToken,
    body: { campaignId, amount: 1000 },
  });
  assert.equal(closedContrib.status, 400);

  // Admin can completely remove a closed/completed fund
  const delCampRes = await api(`/api/donations/campaigns/${campaignId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(delCampRes.status, 200);
  assert.equal(delCampRes.data.deleted, true);

  listRes = await api('/api/donations/campaigns', { token: adminToken });
  assert.ok(!listRes.data.campaigns.some((c) => c.id === campaignId));
});

test('Workshop/event detects full capacity and can be removed by Admin or organizer', async () => {
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@alumini.edu', password: 'Demo@123' },
  });
  const stuLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'priya.patel@student.alumini.edu', password: 'Demo@123' },
  });
  const alumLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'sarah.jenkins@alumni.alumini.edu', password: 'Demo@123' },
  });

  const adminToken = adminLogin.data.token;
  const stuToken = stuLogin.data.token;
  const alumToken = alumLogin.data.token;

  const created = await api('/api/events', {
    method: 'POST',
    token: alumToken,
    body: {
      title: '1-Seat Mock Interview Workshop',
      category: 'Workshop',
      description: 'Intensive 1-on-1 mock workshop.',
      eventDate: '2027-02-01',
      location: 'Zoom',
      capacity: 1,
    },
  });
  assert.equal(created.status, 201);
  const eventId = created.data.event.id;

  // Fill capacity
  const rsvp1 = await api(`/api/events/${eventId}/rsvp`, {
    method: 'POST',
    token: stuToken,
    body: { status: 'going' },
  });
  assert.equal(rsvp1.status, 200);

  const listAfterFull = await api('/api/events?category=Workshop', { token: adminToken });
  const fullEv = listAfterFull.data.events.find((e) => e.id === eventId);
  assert.equal(fullEv.isFull, true);

  // Student cannot remove event
  const stuDel = await api(`/api/events/${eventId}`, { method: 'DELETE', token: stuToken });
  assert.equal(stuDel.status, 403);

  // Student can remove event -> 403; Admin removes workshop
  const adminDel = await api(`/api/events/${eventId}`, { method: 'DELETE', token: adminToken });
  assert.equal(adminDel.status, 200);
  assert.equal(adminDel.data.deleted, true);

  const listAfterDel = await api('/api/events?category=Workshop', { token: adminToken });
  assert.ok(!listAfterDel.data.events.some((e) => e.id === eventId));
});

test('College Registry auto-verifies matching Email+RollNo, requires ID proof if email changed, and Admin imports CSV', async () => {
  // 1) Alumnus using a DIFFERENT email than college record CANNOT auto-verify without ID proof
  const rituEmail = 'ritu.newpersonal@gmail.com';
  const otp1 = await api('/api/auth/send-otp', { method: 'POST', body: { email: rituEmail } });
  const blockedChangedEmail = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Ritu Deshmukh',
      email: rituEmail,
      password: 'Password123',
      role: 'alumni',
      rollNumber: '17CSE0412',
      graduationYear: 2017,
      otpCode: otp1.data.devOtpPreview,
      company: 'Uber',
    },
  });
  assert.equal(blockedChangedEmail.status, 400);

  // 2) Same alumnus uploads College ID proof -> enters Admin Verification Queue (cannot impersonate without Admin check)
  const rituWithId = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Ritu Deshmukh',
      email: rituEmail,
      password: 'Password123',
      role: 'alumni',
      rollNumber: '17CSE0412',
      graduationYear: 2017,
      otpCode: otp1.data.devOtpPreview,
      company: 'Uber',
      idProofImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    },
  });
  assert.equal(rituWithId.status, 201);
  assert.equal(rituWithId.data.pendingApproval, true);
  assert.equal(rituWithId.data.autoVerified, false);

  // 3) Duplicate Roll Number is blocked (409)
  const otpDup = await api('/api/auth/send-otp', { method: 'POST', body: { email: 'imposter@gmail.com' } });
  const dupRollReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Ritu Imposter',
      email: 'imposter@gmail.com',
      password: 'Password123',
      role: 'alumni',
      rollNumber: '17CSE0412',
      graduationYear: 2017,
      otpCode: otpDup.data.devOtpPreview,
      idProofImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    },
  });
  assert.equal(dupRollReg.status, 409);

  // 4) Student matching registered Email + Roll No in College Registry auto-verifies immediately
  const ankitOtp = await api('/api/auth/send-otp', { method: 'POST', body: { email: 'ankit.sharma@gmail.com' } });
  const ankitReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Ankit Sharma',
      email: 'ankit.sharma@gmail.com',
      password: 'Password123',
      role: 'student',
      rollNumber: '22CSE1099',
      graduationYear: 2026,
      otpCode: ankitOtp.data.devOtpPreview,
    },
  });
  assert.equal(ankitReg.status, 201);
  assert.equal(ankitReg.data.autoVerified, true);
  assert.equal(ankitReg.data.user.verificationMethod, 'registry_email');
  assert.equal(ankitReg.data.user.rollNumber, '22CSE1099');

  // 5) Admin imports a CSV entry into College Registry
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@alumini.edu', password: 'Demo@123' },
  });
  const importRes = await api('/api/admin/registry', {
    method: 'POST',
    token: adminLogin.data.token,
    body: { csvText: '19CSE0201,Aarav Mehta,aarav@gmail.com,Computer Science & Engineering,2019,alumni' },
  });
  assert.equal(importRes.status, 201);
  assert.equal(importRes.data.imported, 1);

  const importedRec = await InstitutionalRecord.findOne({ rollNumber: '19CSE0201' });
  assert.ok(importedRec);

  // 6) Admin approves Ritu (ID proof signup) -> syncs College Registry email; then Ritu updates email in Settings via OTP
  const approveRitu = await api(`/api/admin/users/${rituWithId.data.user.id}/verify`, {
    method: 'PATCH',
    token: adminLogin.data.token,
    body: { verificationStatus: 'verified' },
  });
  assert.equal(approveRitu.status, 200);

  const rituLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: rituEmail, password: 'Password123' },
  });
  assert.equal(rituLogin.status, 200);

  const updatedEmail = 'ritu.work@uber.com';
  const emailOtpRes = await api('/api/auth/change-email/send-otp', {
    method: 'POST',
    token: rituLogin.data.token,
    body: { newEmail: updatedEmail },
  });
  assert.equal(emailOtpRes.status, 200);

  const changeEmailRes = await api('/api/auth/change-email', {
    method: 'POST',
    token: rituLogin.data.token,
    body: {
      newEmail: updatedEmail,
      otpCode: emailOtpRes.data.devOtpPreview,
      currentPassword: 'Password123',
    },
  });
  assert.equal(changeEmailRes.status, 200);
  assert.equal(changeEmailRes.data.user.email, updatedEmail);
  assert.ok(changeEmailRes.data.token);

  const syncedRegistry = await InstitutionalRecord.findOne({ rollNumber: '17CSE0412' });
  assert.equal(syncedRegistry.email, updatedEmail);

  const loginWithNewEmail = await api('/api/auth/login', {
    method: 'POST',
    body: { email: updatedEmail, password: 'Password123' },
  });
  assert.equal(loginWithNewEmail.status, 200);
});

test('College ID Card signup without email requires Admin approval, supports Roll No login, and later email linking', async () => {
  const sampleProof =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  // 1) Missing both email and rollNumber even with ID card fails (400)
  const missingRollReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Missing Roll',
      password: 'Password123',
      role: 'student',
      idProofImage: sampleProof,
    },
  });
  assert.equal(missingRollReg.status, 400);

  // 2) Register with Roll Number + College ID Card and NO email / NO OTP -> pending Admin approval
  const idOnlyReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Aarav Mehta',
      password: 'Password123',
      role: 'alumni',
      rollNumber: '19CSE0201',
      graduationYear: 2019,
      company: 'Razorpay',
      idProofImage: sampleProof,
    },
  });
  assert.equal(idOnlyReg.status, 201);
  assert.equal(idOnlyReg.data.pendingApproval, true);
  assert.equal(idOnlyReg.data.autoVerified, false);
  assert.equal(idOnlyReg.data.user.emailVerified, false);
  assert.equal(idOnlyReg.data.user.email, undefined);

  // 3) Second user registering without email must not collide on sparse unique email index
  const secondNoEmailReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Kavya Nair',
      password: 'Password123',
      role: 'student',
      rollNumber: '23ECE0108',
      graduationYear: 2027,
      idProofImage: sampleProof,
    },
  });
  assert.equal(secondNoEmailReg.status, 201);
  assert.equal(secondNoEmailReg.data.pendingApproval, true);

  // 4) Login via Roll Number is blocked (403) before Admin approval
  const preApprovalLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: '19CSE0201', password: 'Password123' },
  });
  assert.equal(preApprovalLogin.status, 403);
  assert.equal(preApprovalLogin.data.verificationStatus, 'pending');

  // 5) Admin approves Aarav's College ID Card account
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@alumini.edu', password: 'Demo@123' },
  });
  assert.equal(adminLogin.status, 200);

  const approveRes = await api(`/api/admin/users/${idOnlyReg.data.user.id}/verify`, {
    method: 'PATCH',
    token: adminLogin.data.token,
    body: { verificationStatus: 'verified' },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.data.user.verificationStatus, 'verified');

  // Existing InstitutionalRecord email must not be overwritten while user still has no email
  const regRecordBefore = await InstitutionalRecord.findOne({ rollNumber: '19CSE0201' });
  assert.equal(regRecordBefore.email, 'aarav@gmail.com');

  // 6) Login via Roll Number (case-insensitive) succeeds after Admin approval
  const rollLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: '19cse0201', password: 'Password123' },
  });
  assert.equal(rollLogin.status, 200);
  assert.ok(rollLogin.data.token);
  assert.equal(rollLogin.data.user.rollNumber, '19CSE0201');

  // 7) User adds an email via Settings OTP without needing another ID card
  const linkedEmail = 'aarav.new@razorpay.com';
  const linkOtp = await api('/api/auth/change-email/send-otp', {
    method: 'POST',
    token: rollLogin.data.token,
    body: { newEmail: linkedEmail },
  });
  assert.equal(linkOtp.status, 200);

  const linkRes = await api('/api/auth/change-email', {
    method: 'POST',
    token: rollLogin.data.token,
    body: {
      newEmail: linkedEmail,
      otpCode: linkOtp.data.devOtpPreview,
      currentPassword: 'Password123',
    },
  });
  assert.equal(linkRes.status, 200);
  assert.equal(linkRes.data.user.email, linkedEmail);
  assert.equal(linkRes.data.user.emailVerified, true);

  const regRecordAfter = await InstitutionalRecord.findOne({ rollNumber: '19CSE0201' });
  assert.equal(regRecordAfter.email, linkedEmail);

  const emailLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: linkedEmail, password: 'Password123' },
  });
  assert.equal(emailLogin.status, 200);
});
