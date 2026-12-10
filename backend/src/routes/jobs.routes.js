import { Router } from 'express';
import { Job, CLOSED_JOB_RETENTION_MS } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { User } from '../models/User.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { rankCandidatesForJobWithAi, rankJobsForStudentWithAi } from '../services/aiClient.js';
import { createNotification } from '../services/notificationService.js';
import { escapeRegExp, isSafeHttpUrl } from '../utils/security.js';

const router = Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const cutoff = new Date(Date.now() - CLOSED_JOB_RETENTION_MS);
    await Job.updateMany(
      {
        status: 'closed',
        $or: [
          { closedAt: { $lte: cutoff } },
          { closedAt: null, updatedAt: { $lte: cutoff } },
        ],
      },
      { $set: { status: 'archived' } }
    );

    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const jobType = typeof req.query.jobType === 'string' ? req.query.jobType : '';
    const workMode = typeof req.query.workMode === 'string' ? req.query.workMode : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'open';
    const mine = typeof req.query.mine === 'string' ? req.query.mine : '';

    const filter = {};
    if (status && status !== 'all' && ['open', 'closed', 'flagged'].includes(status)) {
      filter.status = status;
    } else {
      filter.status = { $ne: 'archived' };
    }
    if (jobType && jobType !== 'all') filter.jobType = jobType;
    if (workMode && workMode !== 'all') filter.workMode = workMode;
    if (mine === 'true') filter.postedBy = req.user._id;

    if (search.trim()) {
      const rx = new RegExp(escapeRegExp(search.trim()), 'i');
      filter.$or = [
        { title: rx },
        { company: rx },
        { location: rx },
        { requiredSkills: rx },
        { description: rx },
      ];
    }

    const jobs = await Job.find(filter)
      .populate('postedBy', 'name company jobTitle role avatarInitials')
      .sort({ createdAt: -1 });

    const jobIds = jobs.map((j) => j._id);
    const [appCounts, userApps] = await Promise.all([
      Application.aggregate([
        { $match: { jobId: { $in: jobIds } } },
        { $group: { _id: '$jobId', count: { $sum: 1 } } },
      ]),
      Application.find({ applicantId: req.user._id, jobId: { $in: jobIds } }),
    ]);

    const countMap = Object.fromEntries(appCounts.map((c) => [String(c._id), c.count]));
    const myAppMap = Object.fromEntries(userApps.map((a) => [String(a.jobId), a.toJSON()]));

    let fitMap = {};
    if (req.user.role === 'student' && jobs.length > 0) {
      const aiResult = await rankJobsForStudentWithAi(
        req.user.toJSON(),
        jobs.map((j) => j.toJSON())
      );
      fitMap = Object.fromEntries(aiResult.fits.map((f) => [String(f.job_id), f]));
    }

    const enriched = jobs.map((j) => {
      const obj = j.toJSON();
      const fit = fitMap[obj.id];
      return {
        ...obj,
        applicationCount: countMap[obj.id] || 0,
        myApplication: myAppMap[obj.id] || null,
        aiFitScore: fit ? fit.fit_score : null,
        fitLabel: fit ? fit.fit_label : null,
        matchedSkills: fit ? fit.matched_skills : [],
        missingSkills: fit ? fit.missing_skills : [],
      };
    });

    res.json({ jobs: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireRoles('alumni', 'admin'), async (req, res, next) => {
  try {
    const {
      title,
      company,
      location,
      workMode = 'Hybrid',
      jobType = 'Full-Time',
      compensation,
      description,
      requiredSkills = [],
      experienceLevel = 'Entry Level',
      applicationDeadline = '',
      isReferral = false,
    } = req.body;

    if (!title || !company || !location || !compensation || !description) {
      return res.status(400).json({ error: 'Title, company, location, compensation, and description are required.' });
    }

    const skillsArr = Array.isArray(requiredSkills)
      ? requiredSkills
      : String(requiredSkills || '').split(',').map((s) => s.trim()).filter(Boolean);

    const job = await Job.create({
      postedBy: req.user._id,
      title,
      company,
      location,
      workMode,
      jobType,
      compensation,
      description,
      requiredSkills: skillsArr,
      experienceLevel,
      applicationDeadline,
      isReferral: Boolean(isReferral) || jobType === 'Referral',
    });

    const populated = await job.populate('postedBy', 'name company jobTitle role avatarInitials');

    const students = await User.find({ role: 'student', isActive: true }).limit(15);
    const reqSet = new Set(skillsArr.map((s) => s.toLowerCase()));
    const matchingStudents = students.filter((s) =>
      (s.skills || []).some((sk) => reqSet.has(sk.toLowerCase()))
    );
    await Promise.all(
      matchingStudents.slice(0, 5).map((stu) =>
        createNotification({
          userId: stu._id,
          title: `New ${job.jobType} Match: ${job.title}`,
          body: `${req.user.name} posted ${job.title} at ${job.company}.`,
          link: '/jobs',
        })
      )
    );

    res.status(201).json({ job: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.get('/applications/mine', authenticate, async (req, res, next) => {
  try {
    const apps = await Application.find({ applicantId: req.user._id })
      .populate({
        path: 'jobId',
        populate: { path: 'postedBy', select: 'name company jobTitle' },
      })
      .sort({ createdAt: -1 });

    res.json({ applications: apps.map((a) => a.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.get('/applications/received', authenticate, requireRoles('alumni', 'admin'), async (req, res, next) => {
  try {
    const jobFilter = req.user.role === 'admin' ? {} : { postedBy: req.user._id };
    const myJobs = await Job.find(jobFilter).select('_id');
    const jobIds = myJobs.map((j) => j._id);

    const apps = await Application.find({ jobId: { $in: jobIds } })
      .populate('jobId', 'title company jobType location')
      .populate('applicantId', 'name email department graduationYear skills cgpa bio avatarInitials')
      .sort({ aiFitScore: -1, createdAt: -1 });

    res.json({ applications: apps.map((a) => a.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/applications', authenticate, requireRoles('alumni', 'admin'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found.' });

    if (req.user.role !== 'admin' && String(job.postedBy) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only view applications for your own job postings.' });
    }

    const apps = await Application.find({ jobId: job._id })
      .populate('applicantId', 'name email department graduationYear skills cgpa bio avatarInitials')
      .sort({ createdAt: -1 });

    const candidates = apps.map((a) => a.applicantId?.toJSON()).filter(Boolean);
    const aiRanking = await rankCandidatesForJobWithAi(job.toJSON(), candidates);
    const rankMap = Object.fromEntries(aiRanking.candidates.map((c) => [String(c.candidate_id), c]));

    const enriched = apps
      .map((a) => {
        const obj = a.toJSON();
        const candId = obj.applicantId?.id;
        const ai = rankMap[candId];
        return {
          ...obj,
          aiFitScore: ai ? ai.fit_score : obj.aiFitScore,
          fitLabel: ai ? ai.fit_label : 'Evaluated',
          matchedSkills: ai ? ai.matched_skills : obj.matchedSkills,
          missingSkills: ai ? ai.missing_skills : [],
        };
      })
      .sort((a, b) => (b.aiFitScore || 0) - (a.aiFitScore || 0));

    res.json({ job: job.toJSON(), applications: enriched, aiEngine: aiRanking.engine });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/apply', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found.' });
    if (job.status !== 'open') {
      return res.status(400).json({ error: 'This position is no longer accepting applications.' });
    }

    const existing = await Application.findOne({ jobId: job._id, applicantId: req.user._id });
    if (existing) {
      return res.status(409).json({ error: 'You have already applied to this position.' });
    }

    const resumeUrl = String(req.body.resumeUrl || '').trim();
    if (resumeUrl && !isSafeHttpUrl(resumeUrl)) {
      return res.status(400).json({ error: 'Resume URL must start with http:// or https://' });
    }

    const fitRes = await rankJobsForStudentWithAi(req.user.toJSON(), [job.toJSON()]);
    const fit = fitRes.fits[0] || { fit_score: 75, matched_skills: [] };

    const app = await Application.create({
      jobId: job._id,
      applicantId: req.user._id,
      coverNote: req.body.coverNote || '',
      resumeUrl,
      aiFitScore: fit.fit_score,
      matchedSkills: fit.matched_skills || [],
      status: 'submitted',
    });

    await createNotification({
      userId: job.postedBy,
      title: `New Application for ${job.title}`,
      body: `${req.user.name} applied (${fit.fit_score}% AI Fit).`,
      link: '/jobs',
    });

    const populated = await app.populate('jobId', 'title company jobType location compensation');
    res.status(201).json({ application: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/applications/:appId', authenticate, requireRoles('alumni', 'admin'), async (req, res, next) => {
  try {
    const app = await Application.findById(req.params.appId).populate('jobId');
    if (!app) return res.status(404).json({ error: 'Application not found.' });

    if (req.user.role !== 'admin' && String(app.jobId.postedBy) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the job poster or admin can review this application.' });
    }

    const { status, reviewerNotes } = req.body;
    if (status) app.status = status;
    if (reviewerNotes !== undefined) app.reviewerNotes = reviewerNotes;
    await app.save();

    await createNotification({
      userId: app.applicantId,
      title: `Application Status Updated: ${app.jobId.title}`,
      body: `Your application at ${app.jobId.company} is now "${app.status.replace('_', ' ')}".`,
      link: '/jobs',
    });

    const populated = await Application.findById(app._id)
      .populate('jobId', 'title company jobType location')
      .populate('applicantId', 'name email department graduationYear skills cgpa avatarInitials');

    res.json({ application: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, requireRoles('alumni', 'admin'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found.' });

    if (req.user.role !== 'admin' && String(job.postedBy) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only modify your own job postings.' });
    }

    const fields = ['title', 'company', 'location', 'workMode', 'jobType', 'compensation', 'description', 'status', 'experienceLevel', 'applicationDeadline'];
    for (const f of fields) {
      if (req.body[f] !== undefined) job[f] = req.body[f];
    }
    if (req.body.status === 'closed') {
      job.closedAt = job.closedAt || new Date();
    } else if (req.body.status === 'open') {
      job.closedAt = null;
    }
    if (req.body.requiredSkills !== undefined) {
      job.requiredSkills = Array.isArray(req.body.requiredSkills)
        ? req.body.requiredSkills
        : String(req.body.requiredSkills).split(',').map((s) => s.trim()).filter(Boolean);
    }

    await job.save();
    res.json({ job: job.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, requireRoles('alumni', 'admin'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found.' });

    if (req.user.role !== 'admin' && String(job.postedBy) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only delete your own job postings.' });
    }

    await Application.deleteMany({ jobId: job._id });
    await job.deleteOne();
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
