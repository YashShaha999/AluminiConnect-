import { Router } from 'express';
import { Mentorship } from '../models/Mentorship.js';
import { User } from '../models/User.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { matchMentorsWithAi } from '../services/aiClient.js';
import { createNotification } from '../services/notificationService.js';

const router = Router();

router.get('/recommendations', authenticate, requireRoles('student', 'alumni'), async (req, res, next) => {
  try {
    const mentors = await User.find({
      role: 'alumni',
      verificationStatus: 'verified',
      isActive: true,
    });

    const aiRes = await matchMentorsWithAi(
      req.user.toJSON(),
      mentors.map((m) => m.toJSON())
    );

    const existing = await Mentorship.find({ studentId: req.user._id });
    const reqMap = Object.fromEntries(existing.map((m) => [String(m.mentorId), m.status]));
    const mentorMap = Object.fromEntries(mentors.map((m) => [String(m._id), m.toJSON()]));

    const recommendations = aiRes.matches
      .map((match) => {
        const mentor = mentorMap[String(match.mentor_id)];
        if (!mentor) return null;
        return {
          ...mentor,
          matchScore: match.match_score,
          cosineSimilarity: match.cosine_similarity,
          matchedSkills: match.matched_skills,
          growthSkills: match.growth_skills,
          matchReasons: match.match_reasons,
          existingStatus: reqMap[mentor.id] || null,
        };
      })
      .filter(Boolean);

    res.json({ recommendations, aiEngine: aiRes.engine });
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, requireRoles('student', 'alumni'), async (req, res, next) => {
  try {
    const filter = req.user.role === 'student' ? { studentId: req.user._id } : { mentorId: req.user._id };

    const mentorships = await Mentorship.find(filter)
      .populate('studentId', 'name email department graduationYear skills cgpa avatarInitials')
      .populate('mentorId', 'name email company jobTitle industry department skills avatarInitials')
      .sort({ updatedAt: -1 });

    res.json({ mentorships: mentorships.map((m) => m.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const { mentorId, topic, goalDescription, preferredSlot = 'Weekends, 5:00 PM IST' } = req.body;
    if (!mentorId || !topic || !goalDescription) {
      return res.status(400).json({ error: 'Mentor, topic, and mentorship goal are required.' });
    }

    const mentor = await User.findById(mentorId);
    if (!mentor || mentor.role !== 'alumni' || mentor.verificationStatus !== 'verified') {
      return res.status(404).json({ error: 'Verified alumni mentor not found.' });
    }

    const duplicate = await Mentorship.findOne({
      studentId: req.user._id,
      mentorId: mentor._id,
      status: { $in: ['pending', 'accepted', 'active'] },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'You already have an active or pending mentorship with this mentor.' });
    }

    const aiRes = await matchMentorsWithAi(req.user.toJSON(), [mentor.toJSON()]);
    const matchScore = aiRes.matches[0]?.match_score || 80;

    const mentorship = await Mentorship.create({
      studentId: req.user._id,
      mentorId: mentor._id,
      topic,
      goalDescription,
      preferredSlot,
      aiMatchScore: matchScore,
      status: 'pending',
    });

    await createNotification({
      userId: mentor._id,
      title: 'New Mentorship Request',
      body: `${req.user.name} requested mentorship on "${topic}" (${matchScore}% AI Match).`,
      link: '/mentorship',
    });

    const populated = await Mentorship.findById(mentorship._id)
      .populate('studentId', 'name email department graduationYear skills avatarInitials')
      .populate('mentorId', 'name email company jobTitle industry avatarInitials');

    res.status(201).json({ mentorship: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, requireRoles('alumni'), async (req, res, next) => {
  try {
    const mentorship = await Mentorship.findById(req.params.id);
    if (!mentorship) return res.status(404).json({ error: 'Mentorship record not found.' });

    if (String(mentorship.mentorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the assigned mentor can update this mentorship.' });
    }

    const { status, mentorNotes, meetingLink, sessionsCompleted } = req.body;
    if (status) {
      if (!['pending', 'accepted', 'active', 'completed', 'declined'].includes(status)) {
        return res.status(400).json({ error: 'Invalid mentorship status.' });
      }
      mentorship.status = status;
    }
    if (mentorNotes !== undefined) mentorship.mentorNotes = mentorNotes;
    if (meetingLink !== undefined) {
      const trimmedLink = String(meetingLink).trim();
      if (trimmedLink && !/^https?:\/\//i.test(trimmedLink)) {
        return res.status(400).json({ error: 'Meeting link must start with http:// or https://' });
      }
      mentorship.meetingLink = trimmedLink;
    }
    if (sessionsCompleted !== undefined) {
      const numSessions = Number(sessionsCompleted);
      if (!Number.isFinite(numSessions) || numSessions < 0) {
        return res.status(400).json({ error: 'Sessions completed must be a non-negative number.' });
      }
      mentorship.sessionsCompleted = numSessions;
    }
    await mentorship.save();

    await createNotification({
      userId: mentorship.studentId,
      title: 'Mentorship Status Updated',
      body: `Your mentorship request "${mentorship.topic}" is now ${mentorship.status}.`,
      link: '/mentorship',
    });

    const populated = await Mentorship.findById(mentorship._id)
      .populate('studentId', 'name email department graduationYear skills avatarInitials')
      .populate('mentorId', 'name email company jobTitle industry avatarInitials');

    res.json({ mentorship: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

export default router;
