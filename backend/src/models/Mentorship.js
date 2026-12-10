import mongoose from 'mongoose';

const mentorshipSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    mentorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    topic: { type: String, required: true, trim: true },
    goalDescription: { type: String, required: true },
    preferredSlot: { type: String, default: 'Weekends, 5:00 PM IST' },
    aiMatchScore: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'active', 'completed', 'declined'],
      default: 'pending',
    },
    mentorNotes: { type: String, default: '' },
    meetingLink: { type: String, default: '' },
    sessionsCompleted: { type: Number, default: 0 },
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

mentorshipSchema.index({ studentId: 1, mentorId: 1 });
export const Mentorship = mongoose.model('Mentorship', mentorshipSchema);

