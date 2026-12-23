import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  LayoutDashboard,
  User,
  Bookmark,
  Flag,
  UserPlus,
  FilePlus2,
  FileText,
  CheckSquare,
  Globe,
  Users,
  Tags,
  ScrollText,
  ClipboardList,
  Image as ImageIcon,
  Trash2,
  Bell,
  History,
  BarChart3,
  Settings,
  UserCheck,
  IndianRupee,
  SlidersHorizontal,
  Radio,
  Lightbulb,
  Clapperboard,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import { ROLES } from './utils/constants';
import { WelcomePage } from './pages/auth/WelcomePage';

// Public pages
import { HomePage } from './pages/public/HomePage';
import { ArticleDetailPage } from './pages/public/ArticleDetailPage';
import {
  BreakingNewsPage,
  CategoryPage,
  DistrictNewsPage,
  LatestNewsPage,
  LocationNewsPage,
  ReporterProfilePage,
  SearchPage,
  StateNewsPage,
} from './pages/public/ListingPages';
import {
  AboutPage,
  ComplaintsPage,
  ContactPage,
  CorrectionsPolicyPage,
  EditorialPolicyPage,
  NotFoundPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/public/StaticPages';

// Auth pages
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/auth/AuthPages';

// Reader pages
import {
  ReaderBookmarksPage,
  ReaderComplaintsPage,
  ReaderProfilePage,
  ReporterApplicationPage,
} from './pages/reader/ReaderPages';
import { ReaderNotificationsPage } from './pages/reader/ReaderNotificationsPage';
import { ReaderHistoryPage } from './pages/reader/ReaderHistoryPage';
import { ReaderEkVichaarPage } from './pages/reader/ReaderEkVichaarPage';

// Reporter pages
import {
  ReporterArticlesListPage,
  ReporterEditorPage,
  ReporterOverviewPage,
} from './pages/reporter/ReporterPages';

// Editorial pages
import {
  EditorialOverviewPage,
  EditorialReporterAppsPage,
  EditorialReviewDetailPage,
  EditorialSubmissionsPage,
  EditorialVerifiedReportersPage,
} from './pages/editorial/EditorialPages';

// Admin pages
import {
  AdminArticlesPage,
  AdminAuditLogsPage,
  AdminCategoriesPage,
  AdminComplaintsPage,
  AdminOverviewPage,
  AdminPublishingQueuePage,
  AdminReporterApplicationsPage,
  AdminUsersPage,
} from './pages/admin/AdminPages';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminReportersPage } from './pages/admin/AdminReportersPage';
import { AdminFinancePage } from './pages/admin/AdminFinancePage';
import { AdminReelsPage } from './pages/admin/AdminReelsPage';
import { ReporterFinancePage } from './pages/reporter/ReporterFinancePage';
import { EditorialLiveNewsPage } from './pages/editorial/EditorialLiveNewsPage';
import { EditorialEkVichaarPage } from './pages/editorial/EditorialEkVichaarPage';
import { EkVichaarPage } from './pages/public/EkVichaarPage';

// CMS shared pages
import { MediaLibraryPage } from './pages/cms/MediaLibraryPage';
import { TrashPage } from './pages/cms/TrashPage';
import { TagsManagementPage } from './pages/cms/TagsManagementPage';
import { ArticlePreviewPage } from './pages/cms/ArticlePreviewPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error?.response?.status === 429) return false;
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

const readerNav = [
  { to: '/reader', label: 'मेरी प्रोफ़ाइल', labelEn: 'My Profile', icon: User, end: true },
  { to: '/reader/bookmarks', label: 'सहेजे गए समाचार', labelEn: 'Saved Articles', icon: Bookmark },
  { to: '/reader/history', label: 'पठन इतिहास', labelEn: 'Reading History', icon: History },
  { to: '/welcome', label: 'समाचार पसंद बदलें', labelEn: 'Edit News Preferences', icon: SlidersHorizontal },
  { to: '/reader/notifications', label: 'सूचनाएं', labelEn: 'Notifications', icon: Bell },
  { to: '/reader/complaints', label: 'मेरी शिकायतें', labelEn: 'My Complaints', icon: Flag },
  { to: '/reader/reporter-application', label: 'संवाददाता आवेदन', labelEn: 'Reporter Application', icon: UserPlus },
  { to: '/ek-vichaar/share', label: 'एक विचार साझा करें', labelEn: 'Share Ek Vichaar', icon: Lightbulb },
];

const reporterNav = [
  { to: '/reporter', label: 'ओवरव्यू', labelEn: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/reporter/create', label: 'नया समाचार लिखें', labelEn: 'Create News', icon: FilePlus2 },
  { to: '/reporter/articles', label: 'मेरे समाचार', labelEn: 'My Articles', icon: FileText },
  { to: '/reporter/media', label: 'मीडिया लाइब्रेरी', labelEn: 'Media Library', icon: ImageIcon },
  { to: '/reporter/finance', label: 'कमाई एवं भुगतान', labelEn: 'Earnings & Payouts', icon: IndianRupee },
  { to: '/reporter/trash', label: 'ट्रैश', labelEn: 'Trash', icon: Trash2 },
  { to: '/ek-vichaar/share', label: 'एक विचार साझा करें', labelEn: 'Share Ek Vichaar', icon: Lightbulb },
];

const editorialNav = [
  { to: '/editorial', label: 'ओवरव्यू', labelEn: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/editorial/submissions', permission: 'REVIEW_ARTICLES', label: 'समीक्षा कतार', labelEn: 'Review Queue', icon: CheckSquare },
  { to: '/editorial/ek-vichaar', permission: 'REVIEW_ARTICLES', label: 'एक विचार समीक्षा', labelEn: 'Ek Vichaar Review', icon: Lightbulb },
  { to: '/editorial/reporter-applications', permission: 'MANAGE_REPORTERS', label: 'संवाददाता आवेदन', labelEn: 'Reporter Applications', icon: ClipboardList },
  { to: '/editorial/verified-reporters', permission: 'MANAGE_REPORTERS', label: 'मेरे सत्यापित संवाददाता', labelEn: 'My Verified Reporters', icon: Users },
  { to: '/editorial/reporters', label: 'संवाददाता प्रबंधन', labelEn: 'Reporter Management', icon: UserCheck, permission: 'MANAGE_REPORTERS' },
  { to: '/editorial/categories', label: 'श्रेणियां', labelEn: 'Categories', icon: Tags, permission: 'MANAGE_CATEGORIES_TAGS' },
  { to: '/editorial/tags', label: 'टैग', labelEn: 'Tags', icon: Tags, permission: 'MANAGE_CATEGORIES_TAGS' },
  { to: '/editorial/complaints', label: 'शिकायतें', labelEn: 'Complaints', icon: Flag, permission: 'MANAGE_COMPLAINTS' },
  { to: '/editorial/analytics', label: 'एनालिटिक्स एवं रिपोर्ट्स', labelEn: 'Analytics & Reports', icon: BarChart3, permission: 'VIEW_ANALYTICS' },
  { to: '/editorial/finance', label: 'विज्ञापन और वित्त', labelEn: 'Ads & Finance', icon: IndianRupee, permission: 'MANAGE_ADS_FINANCE' },
  { to: '/editorial/live-news', label: 'लाइव समाचार', labelEn: 'Live News', icon: Radio, permission: 'MANAGE_LIVE_NEWS' },
  { to: '/ek-vichaar/share', label: 'एक विचार साझा करें', labelEn: 'Share Ek Vichaar', icon: Lightbulb },
];

const adminNav = [
  { to: '/admin', label: 'ओवरव्यू', labelEn: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/live-news', label: 'लाइव समाचार', labelEn: 'Live News', icon: Radio },
  { to: '/admin/reels', label: 'रील्स प्रबंधन', labelEn: 'Manage Reels', icon: Clapperboard },
  { to: '/admin/ek-vichaar', label: 'एक विचार समीक्षा', labelEn: 'Ek Vichaar Review', icon: Lightbulb },
  { to: '/admin/publishing-queue', label: 'प्रकाशन कतार', labelEn: 'Publishing Queue', icon: Globe },
  { to: '/admin/articles', label: 'सभी समाचार', labelEn: 'All Articles', icon: FileText },
  { to: '/admin/media', label: 'मीडिया लाइब्रेरी', labelEn: 'Media Library', icon: ImageIcon },
  { to: '/admin/reporters', label: 'संवाददाता प्रबंधन', labelEn: 'Reporters', icon: UserCheck },
  { to: '/admin/reporter-applications', label: 'संवाददाता आवेदन', labelEn: 'Reporter Applications', icon: ClipboardList },
  { to: '/admin/users', label: 'उपयोगकर्ता प्रबंधन', labelEn: 'Users & Roles', icon: Users },
  { to: '/admin/categories', label: 'श्रेणियां', labelEn: 'Categories', icon: Tags },
  { to: '/admin/tags', label: 'टैग प्रबंधन', labelEn: 'Tags', icon: Tags },
  { to: '/admin/complaints', label: 'शिकायतें', labelEn: 'Complaints', icon: Flag },
  { to: '/admin/analytics', label: 'एनालिटिक्स एवं रिपोर्ट्स', labelEn: 'Analytics & Reports', icon: BarChart3 },
  { to: '/admin/finance', label: 'मुद्रीकरण एवं वित्त', labelEn: 'Monetization & Finance', icon: IndianRupee },
  { to: '/admin/settings', label: 'वेबसाइट सेटिंग्स', labelEn: 'Website Settings', icon: Settings },
  { to: '/admin/audit-logs', label: 'ऑडिट लॉग्स', labelEn: 'Audit Logs', icon: ScrollText },
  { to: '/ek-vichaar/share', label: 'एक विचार साझा करें', labelEn: 'Share Ek Vichaar', icon: Lightbulb },
];

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <BrowserRouter>
          <Routes>
            <Route path="/welcome" element={<ProtectedRoute><WelcomePage /></ProtectedRoute>} />
            {/* Public Newspaper Website */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/latest" element={<LatestNewsPage />} />
              <Route path="/breaking" element={<BreakingNewsPage />} />
              <Route path="/ek-vichaar" element={<EkVichaarPage />} />
              <Route
                path="/ek-vichaar/share"
                element={
                  <ProtectedRoute allowedRoles={Object.values(ROLES)}>
                    <ReaderEkVichaarPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/category/:slug" element={<CategoryPage />} />
              <Route path="/state/:stateSlug" element={<StateNewsPage />} />
              <Route path="/district/:stateSlug/:districtSlug" element={<DistrictNewsPage />} />
              <Route path="/location/:id" element={<LocationNewsPage />} />
              <Route path="/news/:slug" element={<ProtectedRoute><ArticleDetailPage /></ProtectedRoute>} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/reporters/:id" element={<ReporterProfilePage />} />
              <Route path="/author/:id" element={<ReporterProfilePage />} />

              {/* Auth */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Editorial & Policy Pages */}
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/editorial-policy" element={<EditorialPolicyPage />} />
              <Route path="/corrections-policy" element={<CorrectionsPolicyPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/complaints" element={<ComplaintsPage />} />

              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Reader Dashboard */}
            <Route
              path="/reader"
              element={
                <ProtectedRoute
                  allowedRoles={[ROLES.READER, ROLES.REPORTER, ROLES.CO_ADMIN, ROLES.ADMIN]}
                >
                  <DashboardLayout title="पाठक डैशबोर्ड" titleEn="Reader Dashboard" navItems={readerNav} />
                </ProtectedRoute>
              }
            >
              <Route index element={<ReaderProfilePage />} />
              <Route path="profile" element={<ReaderProfilePage />} />
              <Route path="bookmarks" element={<ReaderBookmarksPage />} />
              <Route path="history" element={<ReaderHistoryPage />} />
              <Route path="notifications" element={<ReaderNotificationsPage />} />
              <Route path="complaints" element={<ReaderComplaintsPage />} />
              <Route path="reporter-application" element={<ReporterApplicationPage />} />
            </Route>

            {/* Reporter Dashboard */}
            <Route
              path="/reporter"
              element={
                <ProtectedRoute allowedRoles={[ROLES.REPORTER, ROLES.ADMIN]}>
                  <DashboardLayout title="संवाददाता न्यूज़ रूम" titleEn="Reporter Newsroom" navItems={reporterNav} />
                </ProtectedRoute>
              }
            >
              <Route index element={<ReporterOverviewPage />} />
              <Route path="create" element={<ReporterEditorPage />} />
              <Route path="articles" element={<ReporterArticlesListPage />} />
              <Route path="articles/:id" element={<ReporterEditorPage />} />
              <Route path="articles/:id/preview" element={<ArticlePreviewPage />} />
              <Route path="media" element={<MediaLibraryPage />} />
              <Route path="finance" element={<ReporterFinancePage />} />
              <Route path="trash" element={<TrashPage />} />
            </Route>

            {/* Co-Admin Editorial Dashboard */}
            <Route
              path="/editorial"
              element={
                <ProtectedRoute allowedRoles={[ROLES.CO_ADMIN, ROLES.ADMIN]}>
                  <DashboardLayout title="संपादकीय समीक्षा कक्ष" titleEn="Editorial Review Desk" navItems={editorialNav} />
                </ProtectedRoute>
              }
            >
              <Route index element={<EditorialOverviewPage />} />
              <Route path="submissions" element={<ProtectedRoute requiredPermission="REVIEW_ARTICLES"><EditorialSubmissionsPage /></ProtectedRoute>} />
              <Route path="ek-vichaar" element={<ProtectedRoute requiredPermission="REVIEW_ARTICLES"><EditorialEkVichaarPage /></ProtectedRoute>} />
              <Route path="articles/:id" element={<ProtectedRoute requiredPermission="REVIEW_ARTICLES"><EditorialReviewDetailPage /></ProtectedRoute>} />
              <Route path="reporter-applications" element={<ProtectedRoute requiredPermission="MANAGE_REPORTERS"><EditorialReporterAppsPage /></ProtectedRoute>} />
              <Route path="verified-reporters" element={<ProtectedRoute requiredPermission="MANAGE_REPORTERS"><EditorialVerifiedReportersPage /></ProtectedRoute>} />
              <Route path="reporters" element={<ProtectedRoute requiredPermission="MANAGE_REPORTERS"><AdminReportersPage /></ProtectedRoute>} />
              <Route path="categories" element={<ProtectedRoute requiredPermission="MANAGE_CATEGORIES_TAGS"><AdminCategoriesPage /></ProtectedRoute>} />
              <Route path="tags" element={<ProtectedRoute requiredPermission="MANAGE_CATEGORIES_TAGS"><TagsManagementPage /></ProtectedRoute>} />
              <Route path="complaints" element={<ProtectedRoute requiredPermission="MANAGE_COMPLAINTS"><AdminComplaintsPage /></ProtectedRoute>} />
              <Route path="analytics" element={<ProtectedRoute requiredPermission="VIEW_ANALYTICS"><AdminAnalyticsPage /></ProtectedRoute>} />
              <Route path="finance" element={<ProtectedRoute requiredPermission="MANAGE_ADS_FINANCE"><AdminFinancePage /></ProtectedRoute>} />
              <Route path="live-news" element={<ProtectedRoute requiredPermission="MANAGE_LIVE_NEWS"><EditorialLiveNewsPage /></ProtectedRoute>} />
            </Route>

            {/* Admin Dashboard */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                  <DashboardLayout title="मुख्य संपादक (Admin)" titleEn="Chief Editor (Admin)" navItems={adminNav} />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="live-news" element={<EditorialLiveNewsPage />} />
              <Route path="reels" element={<AdminReelsPage />} />
              <Route path="ek-vichaar" element={<EditorialEkVichaarPage />} />
              <Route path="publishing-queue" element={<AdminPublishingQueuePage />} />
              <Route path="articles" element={<AdminArticlesPage />} />
              <Route path="media" element={<MediaLibraryPage />} />
              <Route path="reporters" element={<AdminReportersPage />} />
              <Route path="reporter-applications" element={<AdminReporterApplicationsPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="tags" element={<TagsManagementPage />} />
              <Route path="complaints" element={<AdminComplaintsPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="finance" element={<AdminFinancePage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            </Route>
          </Routes>
          </BrowserRouter>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
    </ErrorBoundary>
  );
}
