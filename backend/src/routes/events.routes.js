import { Router } from 'express';
import { Event } from '../models/Event.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { createNotification } from '../services/notificationService.js';

const router = Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const filter = {};
    if (category && category !== 'all') filter.category = category;
    if (status && status !== 'all') filter.status = status;

    const events = await Event.find(filter)
      .populate('createdBy', 'name role company')
      .sort({ eventDate: 1 });

    const formatted = events.map((ev) => {
      const obj = ev.toJSON();
      const goingCount = (ev.rsvps || []).filter((r) => r.status === 'going').length;
      const myRsvp = (ev.rsvps || []).find((r) => String(r.userId) === String(req.user._id));
      return {
        ...obj,
        rsvpCount: goingCount,
        isFull: goingCount >= ev.capacity,
        totalInterested: (ev.rsvps || []).length,
        myRsvpStatus: myRsvp ? myRsvp.status : null,
      };
    });

    res.json({ events: formatted });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireRoles('admin', 'alumni'), async (req, res, next) => {
  try {
    const { title, category = 'Tech Talk', description, eventDate, eventTime = '6:00 PM IST', location, mode = 'Hybrid', capacity = 150 } = req.body;
    if (!title || !description || !eventDate || !location) {
      return res.status(400).json({ error: 'Title, description, event date, and location are required.' });
    }

    const event = await Event.create({
      createdBy: req.user._id,
      title,
      category,
      description,
      eventDate,
      eventTime,
      location,
      mode,
      capacity: Number(capacity) || 150,
    });

    const populated = await event.populate('createdBy', 'name role company');
    res.status(201).json({ event: populated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/rsvp', authenticate, async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    if (event.status !== 'upcoming') {
      return res.status(400).json({ error: 'RSVPs are only open for upcoming events.' });
    }

    const desiredStatus = req.body.status || 'going';
    if (!['going', 'interested', 'cancel'].includes(desiredStatus)) {
      return res.status(400).json({ error: 'Invalid RSVP status.' });
    }
    const existingIdx = event.rsvps.findIndex((r) => String(r.userId) === String(req.user._id));

    if (desiredStatus === 'cancel') {
      if (existingIdx !== -1) {
        event.rsvps.splice(existingIdx, 1);
      }
      await event.save();
      return res.json({
        myRsvpStatus: null,
        rsvpCount: event.rsvps.filter((r) => r.status === 'going').length,
      });
    }

    let updatedEvent = null;
    if (desiredStatus === 'going' && existingIdx === -1) {
      // Atomic conditional push prevents concurrent RSVPs from exceeding capacity
      updatedEvent = await Event.findOneAndUpdate(
        {
          _id: event._id,
          status: 'upcoming',
          'rsvps.userId': { $ne: req.user._id },
          $expr: {
            $lt: [
              {
                $size: {
                  $filter: {
                    input: '$rsvps',
                    as: 'r',
                    cond: { $eq: ['$$r.status', 'going'] },
                  },
                },
              },
              '$capacity',
            ],
          },
        },
        { $push: { rsvps: { userId: req.user._id, status: 'going', rsvpedAt: new Date() } } },
        { new: true }
      );
      if (!updatedEvent) {
        return res.status(400).json({ error: 'Event capacity is full.' });
      }
    } else if (desiredStatus === 'going' && existingIdx !== -1 && event.rsvps[existingIdx].status !== 'going') {
      updatedEvent = await Event.findOneAndUpdate(
        {
          _id: event._id,
          status: 'upcoming',
          'rsvps.userId': req.user._id,
          $expr: {
            $lt: [
              {
                $size: {
                  $filter: {
                    input: '$rsvps',
                    as: 'r',
                    cond: { $eq: ['$$r.status', 'going'] },
                  },
                },
              },
              '$capacity',
            ],
          },
        },
        { $set: { 'rsvps.$.status': 'going', 'rsvps.$.rsvpedAt': new Date() } },
        { new: true }
      );
      if (!updatedEvent) {
        return res.status(400).json({ error: 'Event capacity is full.' });
      }
    } else {
      if (existingIdx !== -1) {
        event.rsvps[existingIdx].status = desiredStatus;
        event.rsvps[existingIdx].rsvpedAt = new Date();
      } else {
        event.rsvps.push({ userId: req.user._id, status: desiredStatus });
      }
      updatedEvent = await event.save();
    }

    await createNotification({
      userId: req.user._id,
      title: `Event RSVP Confirmed: ${updatedEvent.title}`,
      body: `You are marked as "${desiredStatus}" for ${updatedEvent.eventDate} at ${updatedEvent.location}.`,
      link: '/events',
    });

    res.json({
      myRsvpStatus: desiredStatus,
      rsvpCount: updatedEvent.rsvps.filter((r) => r.status === 'going').length,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, requireRoles('admin', 'alumni'), async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    if (req.user.role !== 'admin' && String(event.createdBy) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the event organizer or admin can update this event.' });
    }

    const fields = ['title', 'category', 'description', 'eventDate', 'eventTime', 'location', 'mode', 'status'];
    for (const f of fields) {
      if (req.body[f] !== undefined) event[f] = req.body[f];
    }
    if (req.body.capacity !== undefined) {
      const numCap = Number(req.body.capacity);
      if (!numCap || numCap < 1) {
        return res.status(400).json({ error: 'Capacity must be at least 1.' });
      }
      event.capacity = numCap;
    }
    await event.save();
    res.json({ event: event.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, requireRoles('admin', 'alumni'), async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    if (req.user.role !== 'admin' && String(event.createdBy) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the event organizer or admin can remove this event.' });
    }

    await event.deleteOne();
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
