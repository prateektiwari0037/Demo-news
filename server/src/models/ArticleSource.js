import mongoose from 'mongoose';
import { CONFIDENTIALITY_LEVELS, SOURCE_TYPES } from '../constants/index.js';

const articleSourceSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      enum: SOURCE_TYPES,
      default: 'ON_GROUND_REPORTING',
    },
    sourceName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    sourceUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    verificationNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
      select: false,
    },
    reliabilityAssessment: {
      type: String,
      enum: ['HIGH', 'MEDIUM', 'LOW', 'UNVERIFIED'],
      default: 'UNVERIFIED',
    },
    confidentialityLevel: {
      type: String,
      enum: CONFIDENTIALITY_LEVELS,
      default: 'INTERNAL',
      index: true,
    },
    licensingInformation: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    evidenceMediaIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MediaAsset',
      },
    ],
    collectedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

articleSourceSchema.index({ articleId: 1, confidentialityLevel: 1 });

export const ArticleSource = mongoose.model('ArticleSource', articleSourceSchema);
