import { Router } from 'express';
import { User } from '../models/User.js';
import { Job } from '../models/Job.js';
import { Mentorship } from '../models/Mentorship.js';
import { Event } from '../models/Event.js';
import { authenticate } from '../middleware/auth.js';
import { escapeRegExp, isSafeHttpUrl, makeInitials } from '../utils/security.js';

const router = Router();

router.get('/public-stats', async (_req, res, next) => {
  try {
    const [students, alumni, openJobs, activeMentorships, upcomingEvents, featuredAlumni] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'alumni', verificationStatus: 'verified', isActive: true }),
      Job.countDocuments({ status: 'open' }),
      Mentorship.countDocuments({ status: { $in: ['accepted', 'active'] } }),
      Event.countDocuments({ status: 'upcoming' }),
      User.find({ role: 'alumni', verificationStatus: 'verified', isActive: true })
        .sort({ experienceYears: -1 })
        .limit(4),
    ]);

    res.json({
      stats: { students, alumni, openJobs, activeMentorships, upcomingEvents },
      featuredAlumni: featuredAlumni.map((u) => u.toJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/directory', authenticate, async (req, res, next) => {
  try {
    const role = typeof req.query.role === 'string' ? req.query.role : 'alumni';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const department = typeof req.query.department === 'string' ? req.query.department : '';
    const company = typeof req.query.company === 'string' ? req.query.company : '';
    const graduationYear = typeof req.query.graduationYear === 'string' ? req.query.graduationYear : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill : '';
    const availableForMentorship = typeof req.query.availableForMentorship === 'string' ? req.query.availableForMentorship : '';

    const filter = { isActive: true, verificationStatus: 'verified' };
    if (role && role !== 'all' && ['student', 'alumni'].includes(role)) {
      filter.role = role;
    } else {
      filter.role = { $in: ['alumni', 'student'] };
    }

    if (department) filter.department = new RegExp(escapeRegExp(department.trim()), 'i');
    if (company) filter.company = new RegExp(escapeRegExp(company.trim()), 'i');
    if (graduationYear && Number.isFinite(Number(graduationYear))) filter.graduationYear = Number(graduationYear);
    if (skill) filter.skills = { $elemMatch: { $regex: new RegExp(escapeRegExp(skill.trim()), 'i') } };
    if (availableForMentorship === 'true') filter.isAvailableForMentorship = true;

    if (search.trim()) {
      const rx = new RegExp(escapeRegExp(search.trim()), 'i');
      filter.$or = [
        { name: rx },
        { company: rx },
        { jobTitle: rx },
        { department: rx },
        { industry: rx },
        { skills: rx },
      ];
    }

    const users = await User.find(filter).sort({ graduationYear: -1, name: 1 });
    res.json({ users: users.map((u) => u.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.patch('/me', authenticate, async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'department',
      'graduationYear',
      'rollNumber',
      'company',
      'jobTitle',
      'industry',
      'location',
      'bio',
      'skills',
      'interests',
      'linkedinUrl',
      'githubUrl',
      'portfolioUrl',
      'cgpa',
      'experienceYears',
      'isAvailableForMentorship',
    ];

    for (const urlField of ['linkedinUrl', 'githubUrl', 'portfolioUrl']) {
      if (req.body[urlField] !== undefined && !isSafeHttpUrl(req.body[urlField])) {
        return res.status(400).json({ error: `${urlField} must start with http:// or https://` });
      }
    }

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        req.user[field] = req.body[field];
      }
    }

    if (typeof req.user.skills === 'string') {
      req.user.skills = req.user.skills.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (typeof req.user.interests === 'string') {
      req.user.interests = req.user.interests.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (req.body.name) {
      req.user.avatarInitials = makeInitials(req.body.name);
    }
    if (req.body.preferences && typeof req.body.preferences === 'object') {
      const current = req.user.preferences?.toObject ? req.user.preferences.toObject() : (req.user.preferences || {});
      req.user.preferences = { ...current, ...req.body.preferences };
    }

    await req.user.save();
    res.json({ user: req.user.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ user: user.toJSON() });
  } catch (err) {
    next(err);
  }
});

export default router;
