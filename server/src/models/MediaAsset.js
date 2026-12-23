import mongoose from 'mongoose';
import {
  MEDIA_PROCESSING_STATUS,
  MEDIA_TYPES,
  MEDIA_VISIBILITY,
} from '../constants/index.js';

const mediaAssetSchema = new mongoose.Schema(
  {
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalFilename: {
      type: String,
      required: true,
      maxlength: 255,
    },
    storedFilename: {
      type: String,
      required: true,
      unique: true,
    },
    thumbnailFilename: {
      type: String,
      default: '',
    },
    mimeType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    width: {
      type: Number,
      default: null,
    },
    height: {
      type: Number,
      default: null,
    },
    storagePath: {
      type: String,
      required: true,
    },
    publicUrl: {
      type: String,
      default: '',
    },
    thumbnailUrl: {
      type: String,
      default: '',
    },
    visibility: {
      type: String,
      enum: Object.values(MEDIA_VISIBILITY),
      default: MEDIA_VISIBILITY.PUBLIC,
      index: true,
    },
    mediaType: {
      type: String,
      enum: MEDIA_TYPES,
      default: 'IMAGE',
      index: true,
    },
    storageProvider: {
      type: String,
      default: 'LOCAL',
    },
    durationSeconds: {
      type: Number,
      default: null,
    },
    copyrightInfo: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    checksum: {
      type: String,
      default: '',
      index: true,
    },
    processingStatus: {
      type: String,
      enum: MEDIA_PROCESSING_STATUS,
      default: 'READY',
      index: true,
    },
    derivatives: {
      smallUrl: { type: String, default: '' },
      mediumUrl: { type: String, default: '' },
      largeUrl: { type: String, default: '' },
    },
    failureReason: {
      type: String,
      default: '',
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    altText: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    caption: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    credit: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
  },
  { timestamps: true }
);

export const MediaAsset = mongoose.model('MediaAsset', mediaAssetSchema);
