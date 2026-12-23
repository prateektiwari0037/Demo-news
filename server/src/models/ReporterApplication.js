import mongoose from 'mongoose';
import { REPORTER_APP_STATUS } from '../constants/index.js';

const reporterApplicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    education: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    aadhaarNumber: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '',
    },
    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: '',
    },
    stateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      default: null,
    },
    districtId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      default: null,
    },
    reportingArea: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    experience: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    biography: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    supportingInfo: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    documentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ReporterDocument',
      },
    ],
    status: {
      type: String,
      enum: Object.values(REPORTER_APP_STATUS),
      default: REPORTER_APP_STATUS.SUBMITTED,
      index: true,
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
    rejectionReason: {
      type: String,
      maxlength: 1000,
      default: '',
    },
    adminNotes: {
      type: String,
      maxlength: 1000,
      default: '',
    },
  },
  { timestamps: true }
);

// Prevent multiple active reporter applications for the same user
reporterApplicationSchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: {
        $in: [
          REPORTER_APP_STATUS.DRAFT,
          REPORTER_APP_STATUS.SUBMITTED,
          REPORTER_APP_STATUS.UNDER_REVIEW,
          REPORTER_APP_STATUS.CHANGES_REQUESTED,
        ],
      },
    },
  }
);

export const ReporterApplication = mongoose.model(
  'ReporterApplication',
  reporterApplicationSchema
);
