import mongoose from 'mongoose';

const articleRevisionSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      required: true,
      index: true,
    },
    revisionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    headline: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    subheadline: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    content: {
      type: String,
      required: true,
    },
    contentJson: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    plainText: {
      type: String,
      default: '',
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    readingTimeMinutes: {
      type: Number,
      default: 1,
    },
    language: {
      type: String,
      enum: ['hi', 'en'],
      default: 'hi',
    },
    translations: {
      hi: {
        headline: { type: String, trim: true, maxlength: 220, default: '' },
        subheadline: { type: String, trim: true, maxlength: 250, default: '' },
        content: { type: String, default: '' },
      },
      en: {
        headline: { type: String, trim: true, maxlength: 220, default: '' },
        subheadline: { type: String, trim: true, maxlength: 250, default: '' },
        content: { type: String, default: '' },
      },
    },
    articleType: {
      type: String,
      default: 'STANDARD_NEWS',
    },
    changedFields: [
      {
        type: String,
      },
    ],
    changeReason: {
      type: String,
      maxlength: 400,
      default: '',
    },
    editorRole: {
      type: String,
      default: '',
    },
    previousStatus: {
      type: String,
      default: null,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    stateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      default: null,
    },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      default: null,
    },
    reportingLocation: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    featuredImageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MediaAsset',
      default: null,
    },
    additionalMediaIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MediaAsset',
      },
    ],
    youtubeVideoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    sourceReferences: [
      {
        title: { type: String, trim: true, maxlength: 200 },
        url: { type: String, trim: true, maxlength: 500 },
        note: { type: String, trim: true, maxlength: 400 },
      },
    ],
    confidentialNotes: {
      type: String,
      maxlength: 2000,
      default: '',
      select: false,
    },
    tags: [
      {
        type: String,
        trim: true,
        maxlength: 50,
      },
    ],
    priorityRequest: {
      type: String,
      enum: ['NORMAL', 'HIGH', 'BREAKING'],
      default: 'NORMAL',
    },
    correctionReason: {
      type: String,
      maxlength: 500,
      default: '',
    },
    isImmutable: {
      type: Boolean,
      default: false,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

articleRevisionSchema.index({ articleId: 1, revisionNumber: 1 }, { unique: true });

export const ArticleRevision = mongoose.model(
  'ArticleRevision',
  articleRevisionSchema
);
