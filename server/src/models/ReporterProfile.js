import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../constants/index.js';

const reporterProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    reporterCode: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
      maxlength: 40,
    },
    designation: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'संवाददाता',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 1500,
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
    status: {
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
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const ReporterProfile = mongoose.model(
  'ReporterProfile',
  reporterProfileSchema
);
