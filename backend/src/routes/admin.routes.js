import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { InstitutionalRecord } from '../models/InstitutionalRecord.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Mentorship } from '../models/Mentorship.js';
import { Event } from '../models/Event.js';
import { Donation } from '../models/Donation.js';
import { Campaign } from '../models/Campaign.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { predictEngagementWithAi } from '../services/aiClient.js';
import { createNotification } from '../services/notificationService.js';
import { escapeRegExp, makeInitials } from '../utils/security.js';

const router = Router();

async function buildAlumniFeatures() {
  const [alumni, jobs, mentorships, events, donations] = await Promise.all([
    User.find({ role: 'alumni', verificationStatus: 'verified', isActive: true }),
    Job.find({}),
    Mentorship.find({}),
    Event.find({}),
    Donation.find({}),
  ]);

  return alumni.map((a) => {
    const idStr = String(a._id);
    const eventsRsvped = events.filter((e) =>
      (e.rsvps || []).some((r) => String(r.userId) === idStr)
    ).length;
    const mentorshipsCount = mentorships.filter(
      (m) => String(m.mentorId) === idStr && m.status !== 'declined'
    ).length;
    const jobsPosted = jobs.filter((j) => String(j.postedBy) === idStr).length;
    const donationsCount = donations.filter((d) => String(d.donorId) === idStr).length;

    return {
      ...a.toJSON(),
      eventsRsvped,
      mentorshipsCount,
      jobsPosted,
      donationsCount,
    };
  });
}

router.get('/overview', authenticate, requireRoles('admin'), async (_req, res, next) => {
  try {
    const [
      totalStudents,
      verifiedAlumni,
      pendingUsers,
      openJobs,
      totalApplications,
      activeMentorships,
      pendingMentorships,
      upcomingEvents,
      campaigns,
      donationsAgg,
      allJobs,
      deptBreakdown,
    ] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'alumni', verificationStatus: 'verified', isActive: true }),
      User.find({ verificationStatus: 'pending' }).sort({ createdAt: -1 }),
      Job.countDocuments({ status: 'open' }),
      Application.countDocuments({}),
      Mentorship.countDocuments({ status: { $in: ['accepted', 'active', 'completed'] } }),
      Mentorship.countDocuments({ status: 'pending' }),
      Event.countDocuments({ status: 'upcoming' }),
      Campaign.countDocuments({ status: 'active' }),
      Donation.aggregate([
        { $match: { paymentStatus: { $nin: ['pending', 'failed', 'cancelled'] } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Job.find({}).populate('postedBy', 'name company').sort({ createdAt: -1 }).limit(8),
      User.aggregate([
        { $match: { isActive: true, verificationStatus: 'verified', role: { $in: ['student', 'alumni'] } } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const enrichedAlumni = await buildAlumniFeatures();
    const predictive = await predictEngagementWithAi(enrichedAlumni);

    res.json({
      stats: {
        totalStudents,
        verifiedAlumni,
        pendingApprovals: pendingUsers.length,
        openJobs,
        totalApplications,
        activeMentorships,
        pendingMentorships,
        upcomingEvents,
        activeCampaigns: campaigns,
        totalDonationsAmount: donationsAgg[0]?.total || 0,
        totalDonationsCount: donationsAgg[0]?.count || 0,
      },
      pendingQueue: pendingUsers.map((u) => u.toJSON()),
      recentJobs: allJobs.map((j) => j.toJSON()),
      departmentBreakdown: deptBreakdown.map((d) => ({ department: d._id || 'Other', count: d.count })),
      predictiveSummary: predictive.summary,
      aiEngine: predictive.engine,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const role = typeof req.query.role === 'string' ? req.query.role : 'all';
    const verificationStatus = typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const filter = {};
    if (role !== 'all') filter.role = role;
    if (verificationStatus !== 'all') filter.verificationStatus = verificationStatus;
    if (search.trim()) {
      const rx = new RegExp(escapeRegExp(search.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { rollNumber: rx }, { company: rx }, { department: rx }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json({ users: users.map((u) => u.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/verify', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const { verificationStatus, isActive } = req.body;
    if (typeof isActive === 'boolean' && !isActive) {
      if (String(user._id) === String(req.user._id)) {
        return res.status(400).json({ error: 'You cannot deactivate your own Admin account.' });
      }
      if (user.role === 'admin') {
        const activeAdmins = await User.countDocuments({ role: 'admin', isActive: true });
        if (activeAdmins <= 1) {
          return res.status(400).json({ error: 'Cannot deactivate the last remaining active Institute Admin.' });
        }
      }
    }

    if (verificationStatus && ['verified', 'rejected', 'pending'].includes(verificationStatus)) {
      user.verificationStatus = verificationStatus;
      if (verificationStatus === 'verified') {
        user.verificationMethod = 'admin_approved';
      }
    }
    if (typeof isActive === 'boolean') {
      user.isActive = isActive;
    }

    await user.save();

    if (verificationStatus === 'verified') {
      if (user.rollNumber) {
        await InstitutionalRecord.updateOne(
          { rollNumber: user.rollNumber, claimedBy: { $in: [null, user._id] } },
          { $set: { claimedBy: user._id, ...(user.email ? { email: user.email } : {}) } }
        );
      }
      await createNotification({
        userId: user._id,
        title: 'Account Verified by Institute Admin',
        body: 'Welcome to AluminiConnect! Your account is now verified.',
        link: '/dashboard',
      });
    }

    res.json({ user: user.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/admins', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const department = String(req.body.department || 'Alumni Relations & Placement Cell').trim();
    const jobTitle = String(req.body.jobTitle || 'Institute Administrator').trim();

    if (!name || !email || !email.includes('@') || !password) {
      return res.status(400).json({ error: 'Full name, valid email, and password are required.' });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const adminUser = await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      avatarInitials: makeInitials(name),
      department,
      jobTitle,
      industry: 'Higher Education',
      isAvailableForMentorship: false,
      verificationStatus: 'verified',
      verificationMethod: 'admin_approved',
      verificationHint: `Provisioned as Institute Admin by ${req.user.name}`,
      emailVerified: true,
      isActive: true,
    });

    await createNotification({
      userId: adminUser._id,
      title: 'Institute Admin Access Granted',
      body: `${req.user.name} provisioned your Institute Admin account.`,
      link: '/admin',
    });

    res.status(201).json({ user: adminUser.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/role', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const { role } = req.body;
    if (!['student', 'alumni', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Role must be student, alumni, or admin.' });
    }
    if (!user.isActive) {
      return res.status(400).json({ error: 'Cannot change role of an inactive user.' });
    }
    if (role === 'admin' && user.verificationStatus !== 'verified') {
      return res.status(400).json({ error: 'Only verified users can be promoted to Institute Admin.' });
    }
    if (String(user._id) === String(req.user._id) && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot demote your own Admin account.' });
    }
    if (user.role === 'admin' && role !== 'admin') {
      const activeAdmins = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdmins <= 1) {
        return res.status(400).json({ error: 'Cannot demote the last remaining active Institute Admin.' });
      }
    }

    user.role = role;
    user.isAvailableForMentorship = role === 'alumni';
    if (role === 'admin') {
      user.verificationHint = `Promoted to Institute Admin by ${req.user.name}`;
    }
    await user.save();

    await createNotification({
      userId: user._id,
      title: role === 'admin' ? 'Promoted to Institute Admin' : 'Account Role Updated',
      body:
        role === 'admin'
          ? `${req.user.name} promoted your account to Institute Admin.`
          : `Your account role was updated to ${role} by ${req.user.name}.`,
      link: '/dashboard',
    });

    res.json({ user: user.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.get('/registry', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const filter = {};
    if (status === 'claimed') filter.claimedBy = { $ne: null };
    if (status === 'unclaimed') filter.claimedBy = null;
    if (search.trim()) {
      const rx = new RegExp(escapeRegExp(search.trim()), 'i');
      filter.$or = [{ rollNumber: rx }, { name: rx }, { email: rx }, { department: rx }];
    }

    const records = await InstitutionalRecord.find(filter)
      .populate('claimedBy', 'name email role')
      .sort({ graduationYear: -1, rollNumber: 1 })
      .limit(100);

    res.json({ records: records.map((r) => r.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/registry', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const entries = [];
    if (req.body.csvText) {
      const lines = String(req.body.csvText)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      for (const line of lines) {
        if (/^rollnumber\s*,/i.test(line)) continue;
        const [rollNumber, name, email = '', department = 'Computer Science & Engineering', graduationYear = '2026', recordType = 'student'] = line
          .split(',')
          .map((c) => c.trim());
        if (rollNumber && name) {
          entries.push({
            rollNumber: rollNumber.toUpperCase(),
            name,
            email: email.toLowerCase(),
            department: department || 'Computer Science & Engineering',
            graduationYear: Number(graduationYear) || 2026,
            recordType: recordType === 'alumni' ? 'alumni' : 'student',
          });
        }
      }
    } else if (Array.isArray(req.body.records)) {
      for (const r of req.body.records) {
        if (r?.rollNumber && r?.name) {
          entries.push({
            rollNumber: String(r.rollNumber).trim().toUpperCase(),
            name: String(r.name).trim(),
            email: String(r.email || '').trim().toLowerCase(),
            department: String(r.department || 'Computer Science & Engineering').trim(),
            graduationYear: Number(r.graduationYear) || 2026,
            recordType: r.recordType === 'alumni' ? 'alumni' : 'student',
          });
        }
      }
    } else if (req.body.rollNumber && req.body.name) {
      entries.push({
        rollNumber: String(req.body.rollNumber).trim().toUpperCase(),
        name: String(req.body.name).trim(),
        email: String(req.body.email || '').trim().toLowerCase(),
        department: String(req.body.department || 'Computer Science & Engineering').trim(),
        graduationYear: Number(req.body.graduationYear) || 2026,
        recordType: req.body.recordType === 'alumni' ? 'alumni' : 'student',
      });
    }

    if (entries.length === 0) {
      return res.status(400).json({ error: 'Provide at least one valid record (Roll Number and Name).' });
    }

    let upserted = 0;
    for (const entry of entries) {
      await InstitutionalRecord.updateOne(
        { rollNumber: entry.rollNumber },
        { $setOnInsert: { claimedBy: null }, $set: entry },
        { upsert: true }
      );
      upserted += 1;
    }

    res.status(201).json({ imported: upserted });
  } catch (err) {
    next(err);
  }
});

router.delete('/registry/:id', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const rec = await InstitutionalRecord.findById(req.params.id);
    if (!rec) return res.status(404).json({ error: 'Registry record not found.' });
    if (rec.claimedBy) {
      return res.status(400).json({ error: 'Cannot remove a record already linked to a registered user.' });
    }
    await rec.deleteOne();
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/predictive-analytics', authenticate, requireRoles('admin'), async (_req, res, next) => {
  try {
    const enrichedAlumni = await buildAlumniFeatures();
    const predictive = await predictEngagementWithAi(enrichedAlumni);
    res.json(predictive);
  } catch (err) {
    next(err);
  }
});

router.get('/export/csv', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const type = req.query.type || 'users';
    let rows = [];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    if (type === 'donations') {
      const donations = await Donation.find().populate('donorId', 'name email').populate('campaignId', 'title');
      rows.push(['ReceiptCode', 'DonorName', 'DonorEmail', 'Campaign', 'AmountINR', 'PaymentStatus', 'Date'].join(','));
      for (const d of donations) {
        rows.push(
          [
            escapeCsv(d.receiptCode),
            escapeCsv(d.isAnonymous ? 'Anonymous' : d.donorId?.name),
            escapeCsv(d.isAnonymous ? 'hidden' : d.donorId?.email),
            escapeCsv(d.campaignId?.title),
            d.amount,
            escapeCsv(d.paymentStatus || 'paid'),
            escapeCsv(d.createdAt?.toISOString()),
          ].join(',')
        );
      }
    } else if (type === 'jobs') {
      const jobs = await Job.find().populate('postedBy', 'name email');
      rows.push(['Title', 'Company', 'Type', 'Mode', 'Location', 'Compensation', 'Status', 'PostedBy'].join(','));
      for (const j of jobs) {
        rows.push(
          [
            escapeCsv(j.title),
            escapeCsv(j.company),
            escapeCsv(j.jobType),
            escapeCsv(j.workMode),
            escapeCsv(j.location),
            escapeCsv(j.compensation),
            escapeCsv(j.status),
            escapeCsv(j.postedBy?.name),
          ].join(',')
        );
      }
    } else {
      const users = await User.find().sort({ role: 1, name: 1 });
      rows.push(['Name', 'Email', 'Role', 'Department', 'Batch', 'Company', 'VerificationStatus', 'Active'].join(','));
      for (const u of users) {
        rows.push(
          [
            escapeCsv(u.name),
            escapeCsv(u.email),
            escapeCsv(u.role),
            escapeCsv(u.department),
            u.graduationYear || '',
            escapeCsv(u.company),
            escapeCsv(u.verificationStatus),
            u.isActive,
          ].join(',')
        );
      }
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="aluminiconnect-${type}-report.csv"`);
    res.send(rows.join('\n'));
  } catch (err) {
    next(err);
  }
});

export default router;
