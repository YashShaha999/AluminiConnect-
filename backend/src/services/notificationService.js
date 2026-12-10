import { Notification } from '../models/Notification.js';

export async function createNotification({ userId, title, body, link = '', channel = 'in_app' }) {
  if (!userId) return null;
  return Notification.create({
    userId,
    title,
    body,
    link,
    channel,
  });
}
