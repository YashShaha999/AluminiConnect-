import mongoose from 'mongoose';

const rsvpSubSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['going', 'interested'], default: 'going' },
    rsvpedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Tech Talk', 'Alumni Reunion', 'Career Fair', 'Workshop', 'Networking'],
      default: 'Tech Talk',
    },
    description: { type: String, required: true },
    eventDate: { type: String, required: true },
    eventTime: { type: String, default: '6:00 PM IST' },
    location: { type: String, required: true },
    mode: { type: String, enum: ['Online', 'In-Person', 'Hybrid'], default: 'Hybrid' },
    capacity: { type: Number, default: 150 },
    status: { type: String, enum: ['upcoming', 'completed', 'cancelled'], default: 'upcoming' },
    rsvps: { type: [rsvpSubSchema], default: [] },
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

export const Event = mongoose.model('Event', eventSchema);
