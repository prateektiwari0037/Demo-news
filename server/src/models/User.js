import mongoose from 'mongoose';
import {
  ACCOUNT_STATUS,
  CO_ADMIN_PERMISSION_LIST,
  ROLES,
  ROLE_LIST,
} from '../constants/index.js';

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    staffId: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
      maxlength: 40,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '',
    },
    role: {
      type: String,
      enum: ROLE_LIST,
      default: ROLES.READER,
      index: true,
    },
    permissions: {
      type: [String],
      enum: CO_ADMIN_PERMISSION_LIST,
      default: [],
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      maxlength: 500,
      default: '',
    },
    accountStatus: {
      type: String,
      enum: Object.values(ACCOUNT_STATUS),
      default: ACCOUNT_STATUS.ACTIVE,
      index: true,
    },
    statusReason: {
      type: String,
      maxlength: 500,
      default: '',
    },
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
    emailVerified: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    engagementPrefs: {
      trackReadingHistory: { type: Boolean, default: true },
      notifyPublishedNews: { type: Boolean, default: true },
      notifyAnnouncements: { type: Boolean, default: true },
      notifyReplies: { type: Boolean, default: true },
    },
    newsPreferences: {
      language: { type: String, enum: ['hi', 'en'], default: 'hi' },
      stateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
      districtId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
      categoryIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
      completedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
