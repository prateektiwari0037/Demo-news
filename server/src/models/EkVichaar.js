import mongoose from 'mongoose';

const ekVichaarSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    thought: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    mediaType: {
      type: String,
      enum: ['IMAGE', 'VIDEO', null],
      default: null,
    },
    originalFilename: {
      type: String,
      default: '',
      maxlength: 255,
    },
    storedFilename: {
      type: String,
      default: '',
    },
    mimeType: {
      type: String,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

ekVichaarSchema.index({ status: 1, createdAt: -1 });
ekVichaarSchema.index({ userId: 1, createdAt: -1 });

export const EkVichaar = mongoose.model('EkVichaar', ekVichaarSchema);
