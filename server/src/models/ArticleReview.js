import mongoose from 'mongoose';
import { REVIEW_DECISION } from '../constants/index.js';

const articleReviewSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      required: true,
      index: true,
    },
    revisionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ArticleRevision',
      required: true,
      index: true,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    decision: {
      type: String,
      enum: Object.values(REVIEW_DECISION),
      required: true,
    },
    verificationChecklist: {
      headlineAccuracy: { type: Boolean, default: false },
      factualConsistency: { type: Boolean, default: false },
      sourceCredibility: { type: Boolean, default: false },
      reportingLocation: { type: Boolean, default: false },
      categoryRelevance: { type: Boolean, default: false },
      writingQuality: { type: Boolean, default: false },
      mediaAuthenticityAndRights: { type: Boolean, default: false },
      noDuplicateContent: { type: Boolean, default: false },
      noMisleadingClaims: { type: Boolean, default: false },
      noSensitivePersonalInfo: { type: Boolean, default: false },
      noDefamatoryAllegations: { type: Boolean, default: false },
    },
    internalNotes: {
      type: String,
      maxlength: 2000,
      default: '',
    },
    reporterFeedback: {
      type: String,
      maxlength: 2000,
      default: '',
    },
  },
  { timestamps: true }
);

articleReviewSchema.index({ articleId: 1, createdAt: -1 });

export const ArticleReview = mongoose.model('ArticleReview', articleReviewSchema);
