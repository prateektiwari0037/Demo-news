import {
  Location,
  Notification,
  ReporterApplication,
  ReporterDocument,
  ReporterProfile,
  User,
} from '../models/index.js';
import {
  ACCOUNT_STATUS,
  REPORTER_APP_STATUS,
  ROLES,
} from '../constants/index.js';
import { withTransaction } from '../config/db.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from '../utils/errors.js';
import { recordAuditLog } from './auditService.js';

export const reporterService = {
  async submitApplication(user, payload, meta = {}) {
    if (user.role !== ROLES.READER) {
      throw forbidden('केवल पाठक (READER) खाता धारक संवाददाता आवेदन कर सकते हैं।');
    }

    const activeApp = await ReporterApplication.findOne({
      userId: user._id,
      status: {
        $in: [
          REPORTER_APP_STATUS.DRAFT,
          REPORTER_APP_STATUS.SUBMITTED,
          REPORTER_APP_STATUS.UNDER_REVIEW,
          REPORTER_APP_STATUS.CHANGES_REQUESTED,
        ],
      },
    });

    if (activeApp) {
      throw conflict('आपका एक संवाददाता आवेदन पहले से प्रक्रियाधीन है।');
    }

    if (payload.stateId) {
      const state = await Location.findById(payload.stateId);
      if (!state) throw badRequest('अमान्य राज्य चयन।');
    }
    if (payload.districtId) {
      const district = await Location.findById(payload.districtId);
      if (!district) throw badRequest('अमान्य जिला चयन।');
    }

    let validDocIds = [];
    if (Array.isArray(payload.documentIds) && payload.documentIds.length) {
      const docs = await ReporterDocument.find({
        _id: { $in: payload.documentIds },
        userId: user._id,
      });
      validDocIds = docs.map((d) => d._id);
    }

    const application = await ReporterApplication.create({
      userId: user._id,
      fullName: payload.fullName.trim(),
      email: user.email,
      phone: payload.phone.trim(),
      address: (payload.address || '').trim(),
      education: (payload.education || '').trim(),
      aadhaarNumber: (payload.aadhaarNumber || '').trim(),
      panNumber: (payload.panNumber || '').trim().toUpperCase(),
      stateId: payload.stateId || null,
      districtId: payload.districtId || null,
      reportingArea: payload.reportingArea || '',
      experience: payload.experience || '',
      biography: payload.biography || '',
      supportingInfo: payload.supportingInfo || '',
      documentIds: validDocIds,
      status: REPORTER_APP_STATUS.SUBMITTED,
    });

    if (validDocIds.length) {
      await ReporterDocument.updateMany(
        { _id: { $in: validDocIds }, userId: user._id },
        { $set: { applicationId: application._id } }
      );
    }

    await recordAuditLog({
      actorId: user._id,
      action: 'REPORTER_APPLICATION_SUBMITTED',
      entityType: 'ReporterApplication',
      entityId: application._id,
      newState: { status: application.status },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return application;
  },

  async getMyApplication(userId) {
    return ReporterApplication.findOne({ userId })
      .sort({ createdAt: -1 })
      .populate('stateId', 'name nameHindi slug')
      .populate('districtId', 'name nameHindi slug')
      .populate('documentIds', 'originalFilename mimeType fileSize documentType createdAt');
  },

  async listApplications({ status, page = 1, limit = 20 }) {
    const filter = {};
    if (status) filter.status = status;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      ReporterApplication.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'fullName email role accountStatus')
        .populate('reviewedBy', 'fullName staffId email role')
        .populate('stateId', 'name nameHindi')
        .populate('districtId', 'name nameHindi')
        .populate('documentIds', 'originalFilename mimeType fileSize documentType createdAt'),
      ReporterApplication.countDocuments(filter),
    ]);
    return { items, total };
  },

  async listVerifiedReporters({ approvedBy = null, page = 1, limit = 50 } = {}) {
    const filter = {};
    if (approvedBy) filter.approvedBy = approvedBy;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      ReporterProfile.find(filter)
        .sort({ approvedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'fullName email phone role accountStatus')
        .populate('approvedBy', 'fullName staffId email role')
        .populate('stateId', 'name nameHindi')
        .populate('districtId', 'name nameHindi'),
      ReporterProfile.countDocuments(filter),
    ]);
    return { items, total };
  },

  async approveApplication(applicationId, adminUser, payload = {}, meta = {}) {
    return withTransaction(async (session) => {
      const appQuery = ReporterApplication.findById(applicationId);
      const application = session ? await appQuery.session(session) : await appQuery;
      if (!application) throw notFound('आवेदन नहीं मिला।');

      if (
        ![
          REPORTER_APP_STATUS.SUBMITTED,
          REPORTER_APP_STATUS.UNDER_REVIEW,
          REPORTER_APP_STATUS.CHANGES_REQUESTED,
        ].includes(application.status)
      ) {
        throw badRequest(`इस स्थिति (${application.status}) वाले आवेदन को स्वीकृत नहीं किया जा सकता।`);
      }

      const userQuery = User.findById(application.userId);
      const applicant = session ? await userQuery.session(session) : await userQuery;
      if (!applicant) throw notFound('आवेदक उपयोगकर्ता नहीं मिला।');
      if (adminUser.role === ROLES.CO_ADMIN && applicant.role !== ROLES.READER) {
        throw forbidden('Co-admins can only approve applications from reader accounts.');
      }

      const prevStatus = application.status;
      application.status = REPORTER_APP_STATUS.APPROVED;
      application.reviewedBy = adminUser._id;
      application.reviewedAt = new Date();
      application.adminNotes = payload.adminNotes || '';
      if (payload.stateId) application.stateId = payload.stateId;
      if (payload.districtId) application.districtId = payload.districtId;
      await application.save(session ? { session } : undefined);

      const prevRole = applicant.role;
      applicant.role = ROLES.REPORTER;
      applicant.accountStatus = ACCOUNT_STATUS.ACTIVE;
      await applicant.save(session ? { session } : undefined);

      const profileUpdate = {
        displayName: application.fullName,
        designation: payload.designation || 'संवाददाता',
        bio: application.biography || '',
        stateId: application.stateId || null,
        districtId: application.districtId || null,
        reportingArea: application.reportingArea || '',
        status: ACCOUNT_STATUS.ACTIVE,
        approvedBy: adminUser._id,
        approvedAt: new Date(),
      };

      await ReporterProfile.findOneAndUpdate(
        { userId: applicant._id },
        { $set: profileUpdate },
        { upsert: true, new: true, ...(session ? { session } : {}) }
      );

      await Notification.create(
        [
          {
            userId: applicant._id,
            title: 'संवाददाता आवेदन स्वीकृत',
            message: 'बधाई हो! आपका शब्दबाण संवाददाता आवेदन स्वीकृत हो गया है। अब आप न्यूज़ रूम डैशबोर्ड से समाचार भेज सकते हैं।',
            type: 'REPORTER_APPROVED',
            link: '/reporter',
          },
        ],
        session ? { session } : undefined
      );

      await recordAuditLog(
        {
          actorId: adminUser._id,
          action: 'REPORTER_APPLICATION_APPROVED',
          entityType: 'ReporterApplication',
          entityId: application._id,
          previousState: { status: prevStatus, userRole: prevRole },
          newState: { status: application.status, userRole: ROLES.REPORTER },
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
        },
        session
      );

      return application;
    });
  },

  async rejectApplication(applicationId, adminUser, reason, meta = {}) {
    return withTransaction(async (session) => {
      const appQuery = ReporterApplication.findById(applicationId);
      const application = session ? await appQuery.session(session) : await appQuery;
      if (!application) throw notFound('आवेदन नहीं मिला।');

      if (application.status === REPORTER_APP_STATUS.APPROVED) {
        throw badRequest('स्वीकृत आवेदन को अस्वीकार नहीं किया जा सकता।');
      }

      const prevStatus = application.status;
      application.status = REPORTER_APP_STATUS.REJECTED;
      application.reviewedBy = adminUser._id;
      application.reviewedAt = new Date();
      application.rejectionReason = String(reason || '').trim();
      await application.save(session ? { session } : undefined);

      await Notification.create(
        [
          {
            userId: application.userId,
            title: 'संवाददाता आवेदन अस्वीकार',
            message: `आपका आवेदन अस्वीकार किया गया है। कारण: ${application.rejectionReason || 'निर्दिष्ट नहीं'}`,
            type: 'REPORTER_REJECTED',
            link: '/reader/reporter-application',
          },
        ],
        session ? { session } : undefined
      );

      await recordAuditLog(
        {
          actorId: adminUser._id,
          action: 'REPORTER_APPLICATION_REJECTED',
          entityType: 'ReporterApplication',
          entityId: application._id,
          previousState: { status: prevStatus },
          newState: { status: application.status, reason: application.rejectionReason },
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
        },
        session
      );

      return application;
    });
  },
};
