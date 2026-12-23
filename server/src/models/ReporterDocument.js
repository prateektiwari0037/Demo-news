import mongoose from 'mongoose';

const reporterDocumentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReporterApplication',
      default: null,
      index: true,
    },
    documentType: {
      type: String,
      enum: [
        'PROFILE_PHOTO',
        'AADHAAR_CARD',
        'PAN_CARD',
        'EDUCATION_PROOF',
        'ID_PROOF',
        'PRESS_CARD',
        'PORTFOLIO',
        'OTHER',
      ],
      default: 'OTHER',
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
    mimeType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    storagePath: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

export const ReporterDocument = mongoose.model(
  'ReporterDocument',
  reporterDocumentSchema
);
