import mongoose from 'mongoose';
import { ARTICLE_STATUS_LIST } from '../constants/index.js';

const articleStatusHistorySchema = new mongoose.Schema(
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
      default: null,
    },
    fromStatus: {
      type: String,
      enum: [...ARTICLE_STATUS_LIST, null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: ARTICLE_STATUS_LIST,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorRole: {
      type: String,
      default: '',
    },
    note: {
      type: String,
      maxlength: 1000,
      default: '',
    },
  },
  { timestamps: true }
);

articleStatusHistorySchema.index({ articleId: 1, createdAt: -1 });

export const ArticleStatusHistory = mongoose.model(
  'ArticleStatusHistory',
  articleStatusHistorySchema
);
