import mongoose from 'mongoose';

const campaignSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    description: { type: String, required: true },
    goalAmount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['active', 'closed', 'completed'], default: 'active' },
    allowOverflow: { type: Boolean, default: false },
    autoCloseOnGoal: { type: Boolean, default: true },
    closedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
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

export const Campaign = mongoose.model('Campaign', campaignSchema);

