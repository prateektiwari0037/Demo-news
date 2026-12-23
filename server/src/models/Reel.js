import mongoose from 'mongoose';

const reelSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    caption: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    storedFilename: {
      type: String,
      required: true,
      unique: true,
    },
    originalFilename: {
      type: String,
      required: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      enum: ['video/mp4', 'video/webm'],
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

reelSchema.index({ deletedAt: 1, createdAt: -1 });

export const Reel = mongoose.model('Reel', reelSchema);
