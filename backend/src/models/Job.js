import mongoose from 'mongoose';

export const CLOSED_JOB_RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours

const jobSchema = new mongoose.Schema(
  {
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    workMode: { type: String, enum: ['Remote', 'Hybrid', 'On-site'], default: 'Hybrid' },
    jobType: {
      type: String,
      enum: ['Full-Time', 'Internship', 'Referral', 'Part-Time'],
      default: 'Full-Time',
    },
    compensation: { type: String, required: true },
    description: { type: String, required: true },
    requiredSkills: { type: [String], default: [] },
    experienceLevel: { type: String, default: 'Entry Level' },
    applicationDeadline: { type: String, default: '' },
    status: { type: String, enum: ['open', 'closed', 'flagged', 'archived'], default: 'open' },
    closedAt: { type: Date, default: null },
    isReferral: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

jobSchema.index({ status: 1, createdAt: -1 });
export const Job = mongoose.model('Job', jobSchema);
