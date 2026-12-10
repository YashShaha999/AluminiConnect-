import { Router } from 'express';
import { User } from '../models/User.js';
import { Job } from '../models/Job.js';
import { Event } from '../models/Event.js';
import { Campaign } from '../models/Campaign.js';
import { Donation } from '../models/Donation.js';
import { Application } from '../models/Application.js';
import { Mentorship } from '../models/Mentorship.js';
import { optionalAuth } from '../middleware/auth.js';
import { chatWithAi, getAiHealth } from '../services/aiClient.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const health = await getAiHealth();
  res.json(health);
});

router.post('/chat', optionalAuth, async (req, res, next) => {
  try {
    const message = String(req.body.message || '').trim();
    const [mentors, jobs, events, campaigns, donationAgg, totalAlumni, totalStudents, activeMentorships, pendingApprovals] =
      await Promise.all([
        User.find({ role: 'alumni', verificationStatus: 'verified', isActive: true }).limit(8),
        Job.find({ status: 'open' }).sort({ createdAt: -1 }).limit(8),
        Event.find({ status: 'upcoming' }).sort({ eventDate: 1 }).limit(6),
        Campaign.find({ status: 'active' }).limit(5),
        Donation.aggregate([
          { $match: { paymentStatus: { $nin: ['pending', 'failed', 'cancelled'] } } },
          { $group: { _id: '$campaignId', raisedAmount: { $sum: '$amount' } } },
        ]),
        User.countDocuments({ role: 'alumni', verificationStatus: 'verified', isActive: true }),
        User.countDocuments({ role: 'student', isActive: true }),
        Mentorship.countDocuments({ status: { $in: ['accepted', 'active'] } }),
        User.countDocuments({ verificationStatus: 'pending' }),
      ]);

    const raisedMap = Object.fromEntries(donationAgg.map((d) => [String(d._id), d.raisedAmount]));

    let myApplications = [];
    if (req.user) {
      const apps = await Application.find({ applicantId: req.user._id }).populate('jobId', 'title company');
      myApplications = apps.map((a) => ({
        jobTitle: a.jobId?.title,
        company: a.jobId?.company,
        status: a.status,
      }));
    }

    const snapshot = {
      mentors: mentors.map((m) => m.toJSON()),
      jobs: jobs.map((j) => j.toJSON()),
      events: events.map((e) => e.toJSON()),
      campaigns: campaigns.map((c) => {
        const obj = c.toJSON();
        return { ...obj, raisedAmount: raisedMap[obj.id] || 0 };
      }),
      my_applications: myApplications,
      stats: {
        total_alumni: totalAlumni,
        total_students: totalStudents,
        active_mentorships: activeMentorships,
        pending_approvals: pendingApprovals,
      },
    };

    const userContext = req.user
      ? { id: String(req.user._id), name: req.user.name, role: req.user.role }
      : { name: 'Guest', role: 'visitor' };

    const result = await chatWithAi(message, userContext, snapshot);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
