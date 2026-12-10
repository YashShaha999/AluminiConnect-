import mongoose from 'mongoose';

const donationSchema = new mongoose.Schema(
  {
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 1 },
    message: { type: String, default: '' },
    isAnonymous: { type: Boolean, default: false },
    receiptCode: { type: String, required: true, unique: true },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending', 'failed', 'cancelled'],
      default: 'paid',
    },
    paymentReference: { type: String, default: '' },
    adminNotes: { type: String, default: '' },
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

export const Donation = mongoose.model('Donation', donationSchema);

