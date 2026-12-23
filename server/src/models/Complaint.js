import mongoose from 'mongoose';
import { COMPLAINT_STATUS } from '../constants/index.js';

const complaintSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      default: null,
      index: true,
    },
    reporterName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    reporterEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    category: {
      type: String,
      enum: [
        'INACCURACY',
        'FAKE_NEWS',
        'DEFAMATION',
        'PRIVACY',
        'COPYRIGHT',
        'REPORTER_MISCONDUCT',
        'TECHNICAL_ISSUE',
        'ABUSE',
        'INAPPROPRIATE',
        'GENERAL',
        'OTHER',
      ],
      default: 'INACCURACY',
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    status: {
      type: String,
      enum: Object.values(COMPLAINT_STATUS),
      default: COMPLAINT_STATUS.OPEN,
      index: true,
    },
    resolutionNote: {
      type: String,
      maxlength: 1500,
      default: '',
    },
    internalNotes: {
      type: String,
      maxlength: 2000,
      default: '',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    handledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    history: [
      {
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        fromStatus: { type: String, default: '' },
        toStatus: { type: String, default: '' },
        note: { type: String, maxlength: 1000, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const Complaint = mongoose.model('Complaint', complaintSchema);
