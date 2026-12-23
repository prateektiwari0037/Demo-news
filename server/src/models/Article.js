import mongoose from 'mongoose';
import {
  ARTICLE_LANGUAGES,
  ARTICLE_STATUS,
  ARTICLE_STATUS_LIST,
  ARTICLE_TYPES,
} from '../constants/index.js';

const articleSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      default: null,
      index: true,
    },
    stateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      default: null,
      index: true,
    },
    subcategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    secondaryCategoryIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
      },
    ],
    tagIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tag',
      },
    ],
    coAuthorIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    subheadline: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    language: {
      type: String,
      enum: ARTICLE_LANGUAGES,
      default: 'hi',
      index: true,
    },
    articleType: {
      type: String,
      enum: ARTICLE_TYPES,
      default: 'STANDARD_NEWS',
      index: true,
    },
    eventDate: {
      type: Date,
      default: null,
    },
    seo: {
      title: { type: String, trim: true, maxlength: 120, default: '' },
      description: { type: String, trim: true, maxlength: 300, default: '' },
      canonicalUrl: { type: String, trim: true, maxlength: 500, default: '' },
      socialTitle: { type: String, trim: true, maxlength: 160, default: '' },
      socialDescription: { type: String, trim: true, maxlength: 300, default: '' },
      ogImageId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MediaAsset',
        default: null,
      },
    },
    flags: {
      breakingRequested: { type: Boolean, default: false },
      sensitiveContent: { type: Boolean, default: false },
      exclusive: { type: Boolean, default: false },
    },
    copyrightDeclared: {
      type: Boolean,
      default: false,
    },
    copyrightDeclaredAt: {
      type: Date,
      default: null,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    readingTimeMinutes: {
      type: Number,
      default: 1,
    },
    contentHash: {
      type: String,
      default: '',
      index: true,
    },
    // Optimistic concurrency control version
    version: {
      type: Number,
      default: 1,
    },
    // Soft deletion
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ARTICLE_STATUS_LIST,
      default: ARTICLE_STATUS.DRAFT,
      index: true,
    },
    currentRevisionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ArticleRevision',
      default: null,
    },
    verifiedRevisionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ArticleRevision',
      default: null,
    },
    publishedRevisionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ArticleRevision',
      default: null,
    },
    isBreaking: {
      type: Boolean,
      default: false,
      index: true,
    },
    breakingPriority: {
      type: Number,
      default: 0,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    priority: {
      type: Number,
      default: 0,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    publicCorrectionNotice: {
      type: String,
      maxlength: 1000,
      default: '',
    },
    correctionUpdatedAt: {
      type: Date,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    everSubmitted: {
      type: Boolean,
      default: false,
    },
    searchText: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ authorId: 1, status: 1, updatedAt: -1 });
articleSchema.index({ categoryId: 1, status: 1, publishedAt: -1 });
articleSchema.index({ locationId: 1, status: 1, publishedAt: -1 });
articleSchema.index({ stateId: 1, status: 1, publishedAt: -1 });
articleSchema.index({ status: 1, isBreaking: 1, breakingPriority: -1, publishedAt: -1 });
articleSchema.index({ status: 1, isFeatured: 1, priority: -1, publishedAt: -1 });
articleSchema.index({ status: 1, submittedAt: 1 });
articleSchema.index(
  { searchText: 'text' },
  { default_language: 'none', language_override: 'textLanguageOverride' }
);

export const Article = mongoose.model('Article', articleSchema);
