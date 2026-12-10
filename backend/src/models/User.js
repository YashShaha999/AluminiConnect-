import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'alumni', 'admin'], required: true },
    avatarInitials: { type: String, default: 'AC' },
    department: { type: String, default: 'Computer Science & Engineering' },
    graduationYear: { type: Number, default: 2026 },
    rollNumber: { type: String, default: '', trim: true, uppercase: true },
    company: { type: String, default: '' },
    jobTitle: { type: String, default: '' },
    industry: { type: String, default: '' },
    location: { type: String, default: '' },
    bio: { type: String, default: '' },
    skills: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    linkedinUrl: { type: String, default: '' },
    githubUrl: { type: String, default: '' },
    portfolioUrl: { type: String, default: '' },
    cgpa: { type: Number, default: null },
    experienceYears: { type: Number, default: 0 },
    isAvailableForMentorship: { type: Boolean, default: true },
    preferences: {
      emailNotifications: { type: Boolean, default: true },
      jobAlerts: { type: Boolean, default: true },
      mentorshipAlerts: { type: Boolean, default: true },
      eventReminders: { type: Boolean, default: true },
      messageAlerts: { type: Boolean, default: true },
      profileVisibility: {
        type: String,
        enum: ['all_verified', 'alumni_and_admin', 'connections_only'],
        default: 'all_verified',
      },
      showEmailInDirectory: { type: Boolean, default: false },
      enableAiMatching: { type: Boolean, default: true },
      compactDashboard: { type: Boolean, default: false },
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'verified',
    },
    verificationMethod: {
      type: String,
      enum: ['registry_email', 'registry_rollno', 'email_otp', 'admin_approved', 'seeded', 'pending'],
      default: 'pending',
    },
    verificationHint: { type: String, default: '' },
    idProofImage: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: true },
    loginCount: { type: Number, default: 1 },
    lastActiveAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, verificationStatus: 1 });
export const User = mongoose.model('User', userSchema);
