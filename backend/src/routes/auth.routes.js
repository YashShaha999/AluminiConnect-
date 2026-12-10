import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { OtpVerification } from '../models/OtpVerification.js';
import { InstitutionalRecord } from '../models/InstitutionalRecord.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { createNotification } from '../services/notificationService.js';
import {
  checkOtpThrottle,
  clearFailedLogins,
  isLoginBlocked,
  makeInitials,
  recordFailedLogin,
} from '../utils/security.js';

const router = Router();

function shouldExposeDevOtp() {
  return process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEV_OTP_PREVIEW === 'true';
}

router.get('/demo-accounts', (_req, res) => {
  res.json({
    accounts: [
      {
        role: 'student',
        label: 'Student',
        name: 'Alex Johnson',
        subtitle: 'Final Year B.Tech CSE • Batch 2026',
        email: 'alex.johnson@student.alumini.edu',
      },
      {
        role: 'alumni',
        label: 'Alumni',
        name: 'Sarah Jenkins',
        subtitle: 'Senior Cloud Architect @ Google',
        email: 'sarah.jenkins@alumni.alumini.edu',
      },
      {
        role: 'admin',
        label: 'Admin',
        name: 'Dr. Meera Krishnan',
        subtitle: 'Dean of Alumni Relations',
        email: 'admin@gmail.com',
      },
    ],
  });
});

router.get('/setup-status', async (_req, res, next) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin', isActive: true });
    res.json({ needsSetup: adminCount === 0 });
  } catch (err) {
    next(err);
  }
});

router.post('/setup', async (req, res, next) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin', isActive: true });
    if (adminCount > 0) {
      return res.status(403).json({
        error: 'Initial admin setup is already complete. Ask an existing Institute Admin to create or promote admins.',
      });
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const department = String(req.body.department || 'Alumni Relations & Placement Cell').trim();
    const jobTitle = String(req.body.jobTitle || 'Institute Administrator').trim();

    if (!name || !email || !email.includes('@') || !password) {
      return res.status(400).json({ error: 'Full name, valid email, and password are required.' });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      avatarInitials: makeInitials(name),
      department,
      jobTitle,
      industry: 'Higher Education',
      isAvailableForMentorship: false,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
      verificationHint: 'Created via one-time initial Institute Admin setup',
      emailVerified: true,
      isActive: true,
    });

    const token = signToken(admin);
    res.status(201).json({
      token,
      user: admin.toJSON(),
      message: 'Initial Institute Admin created! One-time setup is now locked.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/send-otp', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (checkOtpThrottle(email)) {
      return res.status(429).json({ error: 'Too many OTP requests for this email. Please wait a few minutes.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await OtpVerification.deleteMany({ email, purpose: 'register' });
    await OtpVerification.create({
      email,
      otpCode,
      purpose: 'register',
      expiresAt,
    });

    const payload = {
      message: `6-digit verification OTP sent to ${email}. Valid for 10 minutes.`,
      expiresAt,
    };

    if (shouldExposeDevOtp()) {
      payload.devOtpPreview = otpCode;
    }

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.post('/verify-otp', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otpCode = String(req.body.otpCode || '').trim();

    if (!email || !otpCode) {
      return res.status(400).json({ error: 'Email and OTP code are required.' });
    }

    const record = await OtpVerification.findOne({ email, purpose: 'register' }).sort({ createdAt: -1 });
    if (!record) {
      return res.status(404).json({ error: 'No active OTP found for this email. Please request a new OTP.' });
    }
    if (record.expiresAt < new Date()) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
    }
    if (record.otpCode !== otpCode) {
      return res.status(400).json({ error: 'Invalid OTP code. Please check and try again.' });
    }

    record.verified = true;
    await record.save();

    res.json({ verified: true, message: 'Email verified successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const {
      name,
      email: rawEmail,
      password,
      role = 'student',
      otpCode,
      rollNumber: rawRollNumber = '',
      idProofImage = '',
      department = 'Computer Science & Engineering',
      graduationYear = 2026,
      company = '',
      jobTitle = '',
      industry = '',
      location = '',
      skills = [],
      interests = [],
      bio = '',
    } = req.body;

    const email = String(rawEmail || '').trim().toLowerCase();
    const rollNumber = String(rawRollNumber || '').trim().toUpperCase();
    const numericBatch = Number(graduationYear) || 2026;
    const trimmedProof = String(idProofImage || '').trim();

    if (!name || !password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Name and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (password.length > 128) {
      return res.status(400).json({ error: 'Password cannot exceed 128 characters.' });
    }
    if (!['student', 'alumni'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role selected for self-registration.' });
    }

    if (trimmedProof) {
      const validFormat = /^data:image\/(png|jpe?g|webp);base64,/i.test(trimmedProof) || /^https?:\/\//i.test(trimmedProof);
      if (!validFormat) {
        return res.status(400).json({ error: 'ID proof must be a PNG/JPG/WEBP image or valid image URL.' });
      }
      if (trimmedProof.length > 1_200_000) {
        return res.status(400).json({ error: 'ID proof image is too large (max ~850 KB).' });
      }
    } else if (!email) {
      return res.status(400).json({
        error: 'Please provide an email (with OTP) or upload your College ID Card with your Roll Number.',
      });
    }

    if (trimmedProof && !email && !rollNumber) {
      return res.status(400).json({
        error: 'Roll Number is required when registering via College ID Card without an email.',
      });
    }
    if (email && !email.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    if (email) {
      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
    }
    if (rollNumber) {
      const existingRoll = await User.findOne({ rollNumber });
      if (existingRoll) {
        return res.status(409).json({ error: 'An account with this roll number is already registered.' });
      }
    }

    let emailVerified = false;
    if (email) {
      const otpRecord = await OtpVerification.findOne({ email, purpose: 'register' }).sort({ createdAt: -1 });
      if (!trimmedProof) {
        if (!otpRecord) {
          return res.status(400).json({ error: 'Please verify your email via OTP before registering.' });
        }
        if (!otpRecord.verified) {
          if (!otpCode || otpRecord.otpCode !== String(otpCode).trim() || otpRecord.expiresAt < new Date()) {
            return res.status(400).json({ error: 'Invalid or expired OTP code.' });
          }
          otpRecord.verified = true;
          await otpRecord.save();
        }
        emailVerified = true;
      } else if (otpRecord?.verified) {
        emailVerified = true;
      } else if (otpRecord && otpCode) {
        if (otpRecord.otpCode !== String(otpCode).trim() || otpRecord.expiresAt < new Date()) {
          return res.status(400).json({ error: 'Invalid or expired OTP code.' });
        }
        otpRecord.verified = true;
        await otpRecord.save();
        emailVerified = true;
      }
    }

    const [emailRec, rollRec] = await Promise.all([
      email ? InstitutionalRecord.findOne({ email }) : null,
      rollNumber ? InstitutionalRecord.findOne({ rollNumber }) : null,
    ]);

    let matchedRecord = null;
    let verificationStatus = 'pending';
    let verificationMethod = 'pending';
    let verificationHint = rollNumber
      ? trimmedProof && !email
        ? `College ID Card submitted for Roll No ${rollNumber} (no email — Admin approval required)`
        : 'Pending Institute Admin review'
      : 'Pending Institute Admin review';
    let finalRollNumber = rollNumber;

    if (!trimmedProof && emailVerified) {
      if (rollRec && !rollRec.claimedBy && rollRec.email !== email) {
        return res.status(400).json({
          error:
            'This Roll Number is linked to a different email in college records. Please upload your College ID Card / Proof image so the Admin can verify your changed email.',
        });
      }
      if (emailRec?.claimedBy || rollRec?.claimedBy) {
        verificationHint = 'Matching college record is already claimed by another account — Admin review needed';
      } else {
        verificationStatus = 'verified';
        if (emailRec && (!rollNumber || emailRec.rollNumber === rollNumber)) {
          matchedRecord = emailRec;
          verificationMethod = 'registry_email';
          verificationHint = `Auto-verified via College Email & Roll No (${emailRec.rollNumber})`;
          finalRollNumber = emailRec.rollNumber;
        } else {
          verificationMethod = 'email_otp';
          verificationHint = 'Verified via Email OTP & Password (no Admin approval needed)';
        }
      }
    } else if (rollRec && !rollRec.claimedBy) {
      verificationHint = !email
        ? `College ID Card submitted for Roll No ${rollRec.rollNumber} (no email — Admin approval required)`
        : !emailVerified
          ? `College ID Card submitted for Roll No ${rollRec.rollNumber} with unverified email — Admin approval required`
          : `Email differs from college record (${rollRec.rollNumber}) — ID proof attached for Admin review`;
    } else if (emailRec?.claimedBy || rollRec?.claimedBy) {
      verificationHint = 'Matching college record is already claimed by another account — Admin review needed';
    } else if (trimmedProof) {
      verificationHint = !email
        ? `College ID Card submitted for Roll No ${rollNumber} (no email — Admin approval required)`
        : 'College ID Card submitted — Admin approval required';
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: String(name).trim(),
      ...(email ? { email } : {}),
      passwordHash,
      role,
      avatarInitials: makeInitials(name),
      department: matchedRecord?.department || department,
      graduationYear: matchedRecord?.graduationYear || numericBatch,
      rollNumber: finalRollNumber,
      company,
      jobTitle,
      industry,
      location,
      skills: Array.isArray(skills) ? skills : String(skills || '').split(',').map((s) => s.trim()).filter(Boolean),
      interests: Array.isArray(interests) ? interests : String(interests || '').split(',').map((s) => s.trim()).filter(Boolean),
      bio,
      emailVerified,
      verificationStatus,
      verificationMethod,
      verificationHint,
      idProofImage: trimmedProof,
      isAvailableForMentorship: role === 'alumni',
    });

    if (matchedRecord) {
      matchedRecord.claimedBy = user._id;
      await matchedRecord.save();
    }

    if (verificationStatus === 'pending') {
      const admins = await User.find({ role: 'admin', isActive: true });
      await Promise.all(
        admins.map((admin) =>
          createNotification({
            userId: admin._id,
            title: `New ${role} verification request`,
            body: `${user.name} (${finalRollNumber || user.email || 'ID Proof'}) — ${verificationHint}`,
            link: '/admin',
          })
        )
      );
      return res.status(201).json({
        pendingApproval: true,
        autoVerified: false,
        message: emailVerified
          ? 'Email verified! Your profile and ID proof have been sent for Institute Admin approval.'
          : 'Submitted with your College ID Card! Wait for Institute Admin approval, then sign in with your Roll Number and add your email anytime in Settings.',
        user: user.toJSON(),
      });
    }

    const token = signToken(user);
    res.status(201).json({
      pendingApproval: false,
      autoVerified: true,
      message: matchedRecord
        ? `Verified via College Registry (${finalRollNumber})!`
        : 'Account verified via Email & Password! Welcome to AluminiConnect.',
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const rawIdentifier = req.body.identifier ?? req.body.email;
    if (rawIdentifier !== undefined && typeof rawIdentifier !== 'string') {
      return res.status(400).json({ error: 'Email or Roll Number must be a text value.' });
    }
    if (req.body.password !== undefined && typeof req.body.password !== 'string') {
      return res.status(400).json({ error: 'Password must be a text value.' });
    }

    const identifier = String(rawIdentifier || '').trim();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email or Roll Number and password are required.' });
    }
    if (password.length > 128) {
      return res.status(400).json({ error: 'Password exceeds maximum allowed length.' });
    }
    if (isLoginBlocked(identifier)) {
      return res.status(429).json({
        error: 'Too many failed login attempts. Please wait a few minutes before trying again.',
      });
    }

    const normalizedEmail = identifier.toLowerCase();
    const normalizedRoll = identifier.toUpperCase();
    const user = await User.findOne(
      identifier.includes('@')
        ? { email: normalizedEmail }
        : { $or: [{ rollNumber: normalizedRoll }, { email: normalizedEmail }] }
    );
    if (!user) {
      recordFailedLogin(identifier);
      return res.status(401).json({ error: 'Invalid email/roll number or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      recordFailedLogin(identifier);
      return res.status(401).json({ error: 'Invalid email/roll number or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Your account has been deactivated by the Institute Admin.' });
    }

    if (user.verificationStatus === 'pending') {
      return res.status(403).json({
        error: 'Your account is pending Institute Admin verification. Once approved, you can sign in.',
        verificationStatus: 'pending',
      });
    }

    if (user.verificationStatus === 'rejected') {
      return res.status(403).json({
        error: 'Your verification request was declined. Please contact Alumni Relations.',
        verificationStatus: 'rejected',
      });
    }

    clearFailedLogins(identifier);
    user.loginCount = (user.loginCount || 0) + 1;
    user.lastActiveAt = new Date();
    await user.save();

    const token = signToken(user);
    res.json({ token, user: user.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user.toJSON() });
});

router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
    }

    const valid = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    req.user.passwordHash = await bcrypt.hash(newPassword, 10);
    await req.user.save();

    await createNotification({
      userId: req.user._id,
      title: 'Password Updated',
      body: 'Your AluminiConnect account password was changed successfully.',
      link: '/settings',
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post('/change-email/send-otp', authenticate, async (req, res, next) => {
  try {
    const newEmail = String(req.body.newEmail || '').trim().toLowerCase();
    if (!newEmail || !newEmail.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid new email address.' });
    }
    if (newEmail === req.user.email) {
      return res.status(400).json({ error: 'New email must be different from your current email.' });
    }
    if (checkOtpThrottle(newEmail)) {
      return res.status(429).json({ error: 'Too many OTP requests for this email. Please wait a few minutes.' });
    }

    const existing = await User.findOne({ email: newEmail });
    if (existing) {
      return res.status(409).json({ error: 'This email address is already linked to another account.' });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await OtpVerification.deleteMany({ email: newEmail, purpose: 'change_email' });
    await OtpVerification.create({
      email: newEmail,
      otpCode,
      purpose: 'change_email',
      expiresAt,
    });

    const payload = {
      message: `6-digit verification OTP sent to ${newEmail}. Valid for 10 minutes.`,
      expiresAt,
    };
    if (shouldExposeDevOtp()) {
      payload.devOtpPreview = otpCode;
    }

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.post('/change-email', authenticate, async (req, res, next) => {
  try {
    const newEmail = String(req.body.newEmail || '').trim().toLowerCase();
    const otpCode = String(req.body.otpCode || '').trim();
    const currentPassword = String(req.body.currentPassword || '');

    if (!newEmail || !newEmail.includes('@') || !otpCode || !currentPassword) {
      return res.status(400).json({ error: 'New email, OTP code, and current password are required.' });
    }
    if (newEmail === req.user.email) {
      return res.status(400).json({ error: 'New email must be different from your current email.' });
    }
    if (checkOtpThrottle(newEmail)) {
      return res.status(429).json({ error: 'Too many OTP requests for this email. Please wait a few minutes.' });
    }

    const validPassword = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const existing = await User.findOne({ email: newEmail, _id: { $ne: req.user._id } });
    if (existing) {
      return res.status(409).json({ error: 'This email address is already linked to another account.' });
    }

    const otpRecord = await OtpVerification.findOne({ email: newEmail, purpose: 'change_email' }).sort({ createdAt: -1 });
    if (!otpRecord || otpRecord.expiresAt < new Date() || otpRecord.otpCode !== otpCode) {
      return res.status(400).json({ error: 'Invalid or expired OTP code for new email.' });
    }

    req.user.email = newEmail;
    req.user.emailVerified = true;
    await req.user.save();

    await OtpVerification.deleteMany({ email: newEmail, purpose: 'change_email' });

    const registryQuery = req.user.rollNumber
      ? { $or: [{ claimedBy: req.user._id }, { rollNumber: req.user.rollNumber, claimedBy: null }] }
      : { claimedBy: req.user._id };
    await InstitutionalRecord.updateMany(registryQuery, {
      $set: { email: newEmail, claimedBy: req.user._id },
    });

    await createNotification({
      userId: req.user._id,
      title: 'Email Address Updated',
      body: `Your login email was changed to ${newEmail} and synced with college records.`,
      link: '/settings',
    });

    const token = signToken(req.user);
    res.json({
      token,
      user: req.user.toJSON(),
      message: 'Email updated and synced with college records.',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
