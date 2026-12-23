import mongoose from 'mongoose';

export const REACTION_TYPES = Object.freeze([
  'LIKE',
  'LOVE',
  'INSIGHTFUL',
  'SAD',
]);

const articleReactionSchema = new mongoose.Schema(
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
      index: true,
    },
    reaction: {
      type: String,
      enum: REACTION_TYPES,
      required: true,
    },
  },
  { timestamps: true }
);

// Enforce exactly one active reaction per reader per article
articleReactionSchema.index({ userId: 1, articleId: 1 }, { unique: true });
articleReactionSchema.index({ articleId: 1, reaction: 1 });

export const ArticleReaction = mongoose.model(
  'ArticleReaction',
  articleReactionSchema
);
