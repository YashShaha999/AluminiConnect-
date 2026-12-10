import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { makeInitials } from '../utils/security.js';

/**
 * Bootstraps an initial Institute Admin account from environment variables
 * ONLY when zero active Admin accounts exist in MongoDB.
 */
export async function bootstrapAdminFromEnv() {
  const email = String(process.env.BOOTSTRAP_ADMIN_EMAIL || process.env.ADMIN_EMAIL || '')
    .trim()
    .toLowerCase();
  const password = String(process.env.BOOTSTRAP_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '');
  const name = String(process.env.BOOTSTRAP_ADMIN_NAME || process.env.ADMIN_NAME || 'Institute Admin').trim();

  if (!email || !password || password.length < 6 || password.length > 128) {
    return { bootstrapped: false, reason: 'No bootstrap admin credentials configured' };
  }

  const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
  if (activeAdminCount > 0) {
    return { bootstrapped: false, reason: 'Active admin already exists' };
  }

  const existingEmail = await User.findOne({ email });
  if (existingEmail) {
    return { bootstrapped: false, reason: 'Configured bootstrap email is already registered' };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = await User.create({
    name,
    email,
    passwordHash,
    role: 'admin',
    avatarInitials: makeInitials(name),
    department: 'Alumni Relations & Placement Cell',
    jobTitle: 'System Administrator',
    industry: 'Higher Education',
    isAvailableForMentorship: false,
    verificationStatus: 'verified',
    verificationMethod: 'seeded',
    verificationHint: 'Initial Institute Admin bootstrapped from environment config',
    emailVerified: true,
    isActive: true,
  });

  return { bootstrapped: true, adminId: String(admin._id), email: admin.email };
}
