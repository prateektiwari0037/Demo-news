import mongoose from 'mongoose';

const mediaJobSchema = new mongoose.Schema(
  {
    mediaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MediaAsset',
      required: true,
      index: true,
    },
    jobType: {
      type: String,
      enum: ['IMAGE_OPTIMIZE', 'VIDEO_PROCESS', 'CLEANUP'],
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
    failureReason: {
      type: String,
      default: '',
    },
    scheduledAt: {
      type: Date,
      default: Date.now,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

mediaJobSchema.index({ status: 1, scheduledAt: 1 });

export const MediaJob = mongoose.model('MediaJob', mediaJobSchema);
