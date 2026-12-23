import mongoose from 'mongoose';

const readingHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      required: true,
    },
    lastViewedAt: {
      type: Date,
      default: Date.now,
    },
    progressPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  { timestamps: true }
);

// Prevent duplicate history entries per reader per article
readingHistorySchema.index({ userId: 1, articleId: 1 }, { unique: true });
readingHistorySchema.index({ userId: 1, lastViewedAt: -1 });

export const ReadingHistory = mongoose.model(
  'ReadingHistory',
  readingHistorySchema
);
