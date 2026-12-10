import { Router } from 'express';
import mongoose from 'mongoose';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { Mentorship } from '../models/Mentorship.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { authenticate } from '../middleware/auth.js';
import { createNotification } from '../services/notificationService.js';

const router = Router();

async function getConnectionReasonMap(user) {
  const meId = user._id;
  const meStr = String(meId);
  const reasonMap = new Map();

  const [activeMentorships, myJobs, myApps] = await Promise.all([
    Mentorship.find({
      status: { $in: ['accepted', 'active'] },
      $or: [{ studentId: meId }, { mentorId: meId }],
    }).select('studentId mentorId'),
    Job.find({ postedBy: meId }).select('_id'),
    Application.find({ applicantId: meId }).populate('jobId', 'postedBy'),
  ]);

  for (const m of activeMentorships) {
    const sId = String(m.studentId);
    const mId = String(m.mentorId);
    if (sId === meStr && mId !== meStr) {
      reasonMap.set(mId, 'Active Mentor');
    } else if (mId === meStr && sId !== meStr) {
      reasonMap.set(sId, 'Active Mentee');
    }
  }

  for (const app of myApps) {
    const posterId = app.jobId?.postedBy ? String(app.jobId.postedBy) : null;
    if (posterId && posterId !== meStr && !reasonMap.has(posterId)) {
      reasonMap.set(posterId, 'Job Contact');
    }
  }

  if (myJobs.length > 0) {
    const appsForMyJobs = await Application.find({
      jobId: { $in: myJobs.map((j) => j._id) },
    }).select('applicantId');
    for (const app of appsForMyJobs) {
      const appUserId = String(app.applicantId);
      if (appUserId !== meStr && !reasonMap.has(appUserId)) {
        reasonMap.set(appUserId, 'Job Applicant');
      }
    }
  }

  return reasonMap;
}

router.get('/conversations', authenticate, async (req, res, next) => {
  try {
    const meId = String(req.user._id);
    const [messages, reasonMap] = await Promise.all([
      Message.find({
        $or: [{ senderId: req.user._id }, { receiverId: req.user._id }],
      }).sort({ createdAt: -1 }),
      getConnectionReasonMap(req.user),
    ]);

    const threadMap = new Map();
    for (const msg of messages) {
      const senderStr = String(msg.senderId);
      const receiverStr = String(msg.receiverId);
      const peerId = senderStr === meId ? receiverStr : senderStr;

      if (!threadMap.has(peerId)) {
        threadMap.set(peerId, {
          peerId,
          lastMessage: msg.content,
          lastMessageAt: msg.createdAt,
          unreadCount: 0,
        });
      }
      if (receiverStr === meId && !msg.isRead) {
        threadMap.get(peerId).unreadCount += 1;
      }
    }

    const peerIds = [...threadMap.keys()];
    const peers = await User.find({ _id: { $in: peerIds } });
    const peerMap = Object.fromEntries(
      peers.map((p) => {
        const json = p.toJSON();
        json.connectionReason = reasonMap.get(json.id) || (json.role === 'admin' ? 'Institute Admin' : 'Connected');
        return [String(p._id), json];
      })
    );

    const conversations = [...threadMap.values()]
      .map((t) => ({
        ...t,
        peer: peerMap[t.peerId] || null,
      }))
      .filter((t) => t.peer);

    const contactFilter =
      req.user.role === 'admin'
        ? { _id: { $ne: req.user._id }, verificationStatus: 'verified', isActive: true }
        : {
            _id: { $in: [...reasonMap.keys()], $ne: req.user._id },
            verificationStatus: 'verified',
            isActive: true,
          };

    const contacts = await User.find(contactFilter)
      .select('name role company jobTitle department avatarInitials')
      .sort({ name: 1 });

    res.json({
      conversations,
      contacts: contacts.map((c) => {
        const json = c.toJSON();
        json.connectionReason = reasonMap.get(json.id) || (json.role === 'admin' ? 'Institute Admin' : 'Verified Member');
        return json;
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:peerId', authenticate, async (req, res, next) => {
  try {
    const peer = await User.findById(req.params.peerId);
    if (!peer) return res.status(404).json({ error: 'Recipient not found.' });

    await Message.updateMany(
      { senderId: peer._id, receiverId: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );

    const messages = await Message.find({
      $or: [
        { senderId: req.user._id, receiverId: peer._id },
        { senderId: peer._id, receiverId: req.user._id },
      ],
    }).sort({ createdAt: 1 });

    res.json({
      peer: peer.toJSON(),
      messages: messages.map((m) => m.toJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:peerId', authenticate, async (req, res, next) => {
  try {
    const content = String(req.body.content || '').trim();
    if (!content) return res.status(400).json({ error: 'Message content cannot be empty.' });

    const peer = await User.findById(req.params.peerId);
    if (!peer) return res.status(404).json({ error: 'Recipient not found.' });

    const message = await Message.create({
      senderId: req.user._id,
      receiverId: peer._id,
      content,
    });

    await createNotification({
      userId: peer._id,
      title: `New Message from ${req.user.name}`,
      body: content.slice(0, 90),
      link: '/messages',
    });

    res.status(201).json({ message: message.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/:peerId', authenticate, async (req, res, next) => {
  try {
    const { peerId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(peerId)) {
      return res.status(400).json({ error: 'Invalid conversation user ID.' });
    }

    const peerObjectId = new mongoose.Types.ObjectId(peerId);
    const result = await Message.deleteMany({
      $or: [
        { senderId: req.user._id, receiverId: peerObjectId },
        { senderId: peerObjectId, receiverId: req.user._id },
      ],
    });

    res.json({ deleted: true, deletedCount: result.deletedCount || 0 });
  } catch (err) {
    next(err);
  }
});

export default router;
