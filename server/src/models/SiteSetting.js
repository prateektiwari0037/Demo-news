import mongoose from 'mongoose';

const siteSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'main',
    },
    publicationName: {
      type: String,
      default: 'शब्दबाण',
    },
    publicationNameEn: {
      type: String,
      default: 'ShabdBan',
    },
    tagline: {
      type: String,
      default: 'सच की पैनी धार — निष्पक्ष हिंदी समाचार',
    },
    contactEmail: {
      type: String,
      default: 'editor@shabdban.local',
    },
    contactPhone: {
      type: String,
      default: '+91-00000-00000',
    },
    officeAddress: {
      type: String,
      default: 'लखनऊ, उत्तर प्रदेश, भारत',
    },
    grievanceOfficerName: {
      type: String,
      default: 'संपादकीय शिकायत अधिकारी',
    },
    grievanceOfficerEmail: {
      type: String,
      default: 'grievance@shabdban.local',
    },
    socialLinks: {
      facebook: { type: String, default: '' },
      twitter: { type: String, default: '' },
      youtube: { type: String, default: '' },
      instagram: { type: String, default: '' },
    },
    youtubeLiveUrl: {
      type: String,
      trim: true,
      default: '',
    },
    showDemoBanner: {
      type: Boolean,
      default: true,
    },
    announcementEnabled: {
      type: Boolean,
      default: false,
    },
    announcementBanner: {
      type: String,
      maxlength: 500,
      default: '',
    },
    breakingTickerEnabled: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceMessage: {
      type: String,
      maxlength: 500,
      default: 'वेबसाइट रखरखाव कार्य चल रहा है। कृपया कुछ समय बाद पुनः प्रयास करें।',
    },
    seoDefaultTitle: {
      type: String,
      maxlength: 120,
      default: 'शब्दबाण (ShabdBan) — सच की पैनी धार',
    },
    seoDefaultDescription: {
      type: String,
      maxlength: 300,
      default: 'स्थानीय, प्रादेशिक, राष्ट्रीय और अंतरराष्ट्रीय विश्वसनीय हिंदी समाचार।',
    },
    adsEnabled: {
      type: Boolean,
      default: false,
    },
    commentsEnabled: {
      type: Boolean,
      default: false,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export const SiteSetting = mongoose.model('SiteSetting', siteSettingSchema);
