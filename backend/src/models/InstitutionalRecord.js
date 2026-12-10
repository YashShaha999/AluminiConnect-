import mongoose from 'mongoose';

const institutionalRecordSchema = new mongoose.Schema(
  {
    rollNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true, index: true },
    department: { type: String, default: 'Computer Science & Engineering', trim: true },
    graduationYear: { type: Number, required: true },
    recordType: { type: String, enum: ['student', 'alumni'], default: 'student' },
    claimedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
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

export const InstitutionalRecord = mongoose.model('InstitutionalRecord', institutionalRecordSchema);
