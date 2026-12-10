import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    applicantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    coverNote: { type: String, default: '' },
    resumeUrl: { type: String, default: '' },
    aiFitScore: { type: Number, default: 0 },
    matchedSkills: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['submitted', 'under_review', 'shortlisted', 'interview', 'accepted', 'rejected'],
      default: 'submitted',
    },
    reviewerNotes: { type: String, default: '' },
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

applicationSchema.index({ jobId: 1, applicantId: 1 }, { unique: true });
export const Application = mongoose.model('Application', applicationSchema);
