import { Router } from 'express';
import crypto from 'node:crypto';
import { Campaign } from '../models/Campaign.js';
import { Donation } from '../models/Donation.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { createNotification } from '../services/notificationService.js';

const router = Router();

const PAID_MATCH = { paymentStatus: { $nin: ['pending', 'failed', 'cancelled'] } };

async function getCampaignPaidTotal(campaignId, excludeDonationId = null) {
  const match = { campaignId, ...PAID_MATCH };
  if (excludeDonationId) {
    match._id = { $ne: excludeDonationId };
  }
  const agg = await Donation.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return agg[0]?.total || 0;
}

router.get('/campaigns', authenticate, async (_req, res, next) => {
  try {
    const [campaigns, paidAgg, pendingAgg] = await Promise.all([
      Campaign.find().sort({ createdAt: -1 }),
      Donation.aggregate([
        { $match: PAID_MATCH },
        {
          $group: {
            _id: '$campaignId',
            raisedAmount: { $sum: '$amount' },
            donorCount: { $sum: 1 },
          },
        },
      ]),
      Donation.aggregate([
        { $match: { paymentStatus: 'pending' } },
        {
          $group: {
            _id: '$campaignId',
            pendingAmount: { $sum: '$amount' },
            pendingCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const aggMap = Object.fromEntries(paidAgg.map((a) => [String(a._id), a]));
    const pendingMap = Object.fromEntries(pendingAgg.map((a) => [String(a._id), a]));
    const recentDonations = await Donation.find(PAID_MATCH)
      .populate('donorId', 'name company graduationYear role avatarInitials')
      .populate('campaignId', 'title')
      .sort({ createdAt: -1 })
      .limit(10);

    const formattedCampaigns = campaigns.map((c) => {
      const obj = c.toJSON();
      const stats = aggMap[obj.id] || { raisedAmount: 0, donorCount: 0 };
      const pending = pendingMap[obj.id] || { pendingAmount: 0, pendingCount: 0 };
      const progressPct = Math.min(100, Math.round((stats.raisedAmount / obj.goalAmount) * 100));
      const remainingAmount = Math.max(0, obj.goalAmount - stats.raisedAmount);
      const overflowAmount = Math.max(0, stats.raisedAmount - obj.goalAmount);
      return {
        ...obj,
        raisedAmount: stats.raisedAmount,
        donorCount: stats.donorCount,
        pendingAmount: pending.pendingAmount,
        pendingCount: pending.pendingCount,
        remainingAmount,
        overflowAmount,
        progressPct,
      };
    });

    const sanitizedRecent = recentDonations.map((d) => {
      const obj = d.toJSON();
      if (obj.isAnonymous) {
        obj.donorId = { name: 'Anonymous Supporter', company: 'AluminiConnect Community', avatarInitials: 'AS' };
      }
      return obj;
    });

    res.json({ campaigns: formattedCampaigns, recentDonations: sanitizedRecent });
  } catch (err) {
    next(err);
  }
});

router.post('/campaigns', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const { title, category, description, goalAmount, allowOverflow = false, autoCloseOnGoal = true } = req.body;
    const numericGoal = Number(goalAmount);
    if (!title || !category || !description || !numericGoal || numericGoal <= 0) {
      return res.status(400).json({ error: 'Title, category, description, and positive goal amount are required.' });
    }
    const campaign = await Campaign.create({
      title,
      category,
      description,
      goalAmount: numericGoal,
      allowOverflow: Boolean(allowOverflow),
      autoCloseOnGoal: Boolean(autoCloseOnGoal),
      createdBy: req.user._id,
    });
    res.status(201).json({ campaign: campaign.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/campaigns/:id', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });

    const { status, goalAmount, allowOverflow, autoCloseOnGoal, title, category, description } = req.body;
    if (title !== undefined) campaign.title = String(title).trim();
    if (category !== undefined) campaign.category = String(category).trim();
    if (description !== undefined) campaign.description = String(description).trim();

    if (goalAmount !== undefined) {
      const numericGoal = Number(goalAmount);
      if (!numericGoal || numericGoal <= 0) {
        return res.status(400).json({ error: 'Goal amount must be greater than zero.' });
      }
      campaign.goalAmount = numericGoal;
    }
    if (typeof allowOverflow === 'boolean') {
      campaign.allowOverflow = allowOverflow;
    }
    if (typeof autoCloseOnGoal === 'boolean') {
      campaign.autoCloseOnGoal = autoCloseOnGoal;
    }
    if (status && ['active', 'closed', 'completed'].includes(status)) {
      campaign.status = status;
      campaign.closedAt = status === 'active' ? null : (campaign.closedAt || new Date());
    }

    await campaign.save();
    res.json({ campaign: campaign.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/campaigns/:id', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });

    const deletedDonations = await Donation.deleteMany({ campaignId: campaign._id });
    await campaign.deleteOne();

    res.json({
      deleted: true,
      id: req.params.id,
      removedDonationsCount: deletedDonations.deletedCount || 0,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/ledger', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const paymentStatus = typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : 'all';
    const campaignId = typeof req.query.campaignId === 'string' ? req.query.campaignId : 'all';
    const filter = {};
    if (paymentStatus && paymentStatus !== 'all') filter.paymentStatus = paymentStatus;
    if (campaignId && campaignId !== 'all') filter.campaignId = campaignId;

    const donations = await Donation.find(filter)
      .populate('donorId', 'name email company role avatarInitials')
      .populate('campaignId', 'title goalAmount status')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ donations: donations.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/contribute', authenticate, async (req, res, next) => {
  try {
    const {
      campaignId,
      amount,
      message = '',
      isAnonymous = false,
      paymentMode = 'instant',
      paymentReference = '',
    } = req.body;
    const numericAmount = Number(amount);
    if (!campaignId || !numericAmount || numericAmount <= 0) {
      return res.status(400).json({ error: 'Valid campaign and positive donation amount are required.' });
    }

    const campaign = await Campaign.findById(campaignId);
    if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });

    if (campaign.status !== 'active') {
      return res.status(400).json({
        error: `This campaign is ${campaign.status} and is no longer accepting contributions.`,
      });
    }

    const currentRaised = await getCampaignPaidTotal(campaign._id);
    if (!campaign.allowOverflow) {
      const remaining = Math.max(0, campaign.goalAmount - currentRaised);
      if (remaining <= 0) {
        if (campaign.autoCloseOnGoal) {
          campaign.status = 'completed';
          campaign.closedAt = new Date();
          await campaign.save();
        }
        return res.status(400).json({
          error: 'This campaign has already reached its funding goal.',
          remainingAmount: 0,
        });
      }
      if (numericAmount > remaining) {
        return res.status(400).json({
          error: `Amount exceeds remaining goal of ₹${remaining.toLocaleString('en-IN')}. Please enter up to ₹${remaining.toLocaleString('en-IN')}.`,
          remainingAmount: remaining,
        });
      }
    }

    const paymentStatus = paymentMode === 'pledge' ? 'pending' : 'paid';
    const receiptCode = `AC-RCPT-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
    const donation = await Donation.create({
      campaignId: campaign._id,
      donorId: req.user._id,
      amount: numericAmount,
      message,
      isAnonymous: Boolean(isAnonymous),
      receiptCode,
      paymentStatus,
      paymentReference: String(paymentReference || '').trim(),
    });

    if (paymentStatus === 'paid' && campaign.autoCloseOnGoal && !campaign.allowOverflow) {
      if (currentRaised + numericAmount >= campaign.goalAmount) {
        campaign.status = 'completed';
        campaign.closedAt = new Date();
        await campaign.save();
      }
    }

    await createNotification({
      userId: req.user._id,
      title:
        paymentStatus === 'pending'
          ? `Pledge Recorded: ${receiptCode} (Payment Pending)`
          : `Donation Receipt ${receiptCode}`,
      body:
        paymentStatus === 'pending'
          ? `Your pledge of ₹${numericAmount.toLocaleString('en-IN')} to ${campaign.title} is awaiting payment verification.`
          : `Thank you for contributing ₹${numericAmount.toLocaleString('en-IN')} to ${campaign.title}.`,
      link: '/donations',
    });

    const populated = await donation.populate('campaignId', 'title category');
    res.status(201).json({ donation: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/:donationId/payment', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const donation = await Donation.findById(req.params.donationId).populate('campaignId');
    if (!donation) return res.status(404).json({ error: 'Donation record not found.' });

    const { paymentStatus, adminNotes, paymentReference } = req.body;
    if (!['paid', 'pending', 'failed', 'cancelled'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Invalid payment status.' });
    }

    const campaign = donation.campaignId;
    if (paymentStatus === 'paid' && donation.paymentStatus !== 'paid' && campaign) {
      const otherPaid = await getCampaignPaidTotal(campaign._id, donation._id);
      if (!campaign.allowOverflow && otherPaid + donation.amount > campaign.goalAmount) {
        const remaining = Math.max(0, campaign.goalAmount - otherPaid);
        return res.status(400).json({
          error: `Marking this ₹${donation.amount.toLocaleString('en-IN')} pledge paid would exceed the campaign goal (remaining: ₹${remaining.toLocaleString('en-IN')}). Enable Overflow or raise Goal Amount first.`,
        });
      }
      if (campaign.autoCloseOnGoal && !campaign.allowOverflow && otherPaid + donation.amount >= campaign.goalAmount) {
        campaign.status = 'completed';
        campaign.closedAt = new Date();
        await campaign.save();
      }
    }

    donation.paymentStatus = paymentStatus;
    if (adminNotes !== undefined) donation.adminNotes = String(adminNotes).trim();
    if (paymentReference !== undefined) donation.paymentReference = String(paymentReference).trim();
    await donation.save();

    await createNotification({
      userId: donation.donorId,
      title: `Contribution ${donation.receiptCode}: ${paymentStatus.toUpperCase()}`,
      body:
        paymentStatus === 'paid'
          ? `Your ₹${donation.amount.toLocaleString('en-IN')} contribution to ${campaign?.title || 'campaign'} has been verified.`
          : `Your ₹${donation.amount.toLocaleString('en-IN')} pledge (${donation.receiptCode}) was marked ${paymentStatus}.`,
      link: '/donations',
    });

    const populated = await Donation.findById(donation._id)
      .populate('donorId', 'name email company role avatarInitials')
      .populate('campaignId', 'title goalAmount status');

    res.json({ donation: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', authenticate, async (req, res, next) => {
  try {
    const donations = await Donation.find({ donorId: req.user._id })
      .populate('campaignId', 'title category')
      .sort({ createdAt: -1 });
    res.json({ donations: donations.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

export default router;
