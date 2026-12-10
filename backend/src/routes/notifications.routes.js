import { Router } from 'express';
import { Notification, NOTIFICATION_TTL_SECONDS } from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const cutoff = new Date(Date.now() - NOTIFICATION_TTL_SECONDS * 1000);
    await Notification.deleteMany({ userId: req.user._id, createdAt: { $lt: cutoff } });

    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user._id, createdAt: { $gte: cutoff } })
        .sort({ createdAt: -1 })
        .limit(25),
      Notification.countDocuments({ userId: req.user._id, isRead: false, createdAt: { $gte: cutoff } }),
    ]);

    res.json({
      notifications: notifications.map((n) => n.toJSON()),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    await Notification.updateOne({ _id: req.params.id, userId: req.user._id }, { $set: { isRead: true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
