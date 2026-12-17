import { Suspense } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { Toaster } from "@/components/ui/toaster"
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { lazyPage as lazy } from '@/lib/chunkReload';
import AppErrorBoundary from '@/components/AppErrorBoundary';
import AccessibilityMenu from '@/components/AccessibilityMenu';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';

// Layouts
import MainLayout from '@/components/MainLayout';
import AdminLayout from '@/components/AdminLayout';
import AdminRoute from '@/components/AdminRoute';

// Auth Pages. Lazy like the rest: signing in is not part of a first visit,
// and Register pulls the one-time-code field in behind it.
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const PageNotFound = lazy(() => import('@/lib/PageNotFound'));
import { isEn, EN_PREFIX } from '@/lib/i18n';

// Public Pages (Home/Catalog/ShirtDetail stay eager for the critical path)
import Home from '@/pages/Home';
import Catalog from '@/pages/Catalog';
import ShirtDetail from '@/pages/ShirtDetail';
const MysteryBox = lazy(() => import('@/pages/MysteryBox'));
const ReviewInvite = lazy(() => import('@/pages/ReviewInvite'));
const ReviewStart = lazy(() => import('@/pages/ReviewStart'));
const MysteryBoxJoin = lazy(() => import('@/pages/MysteryBoxJoin'));
const RequestShirt = lazy(() => import('@/pages/RequestShirt'));
const Collection = lazy(() => import('@/pages/Collection'));

// Legal pages. Required by Israeli consumer, privacy and accessibility law;
// linked from the footer of every page.
const LegalTerms = lazy(() => import('@/pages/legal/Terms'));
const LegalPrivacy = lazy(() => import('@/pages/legal/Privacy'));
const LegalCookies = lazy(() => import('@/pages/legal/Cookies'));
const LegalShipping = lazy(() => import('@/pages/legal/Shipping'));
const LegalAccessibility = lazy(() => import('@/pages/legal/Accessibility'));
const LegalBusiness = lazy(() => import('@/pages/legal/BusinessDetails'));
const FAQPage = lazy(() => import('@/pages/FAQPage'));
const Contact = lazy(() => import('@/pages/Contact'));
const Guides = lazy(() => import('@/pages/Guides'));
const Guide = lazy(() => import('@/pages/Guide'));
const SizeGuide = lazy(() => import('@/pages/SizeGuide'));

// Protected Customer Pages
const WishlistPage = lazy(() => import('@/pages/WishlistPage'));
const Profile = lazy(() => import('@/pages/Profile'));

// Admin Pages (code-split - only loaded for admins)
const Dashboard = lazy(() => import('@/pages/admin/Dashboard'));
const AddShirt = lazy(() => import('@/pages/admin/AddShirt'));
const BulkImportShirts = lazy(() => import('@/pages/admin/BulkImportShirts'));
const ManageShirts = lazy(() => import('@/pages/admin/ManageShirts'));
const EditShirt = lazy(() => import('@/pages/admin/EditShirt'));
const ManageRequests = lazy(() => import('@/pages/admin/ManageRequests'));
const ManageShirtRequests = lazy(() => import('@/pages/admin/ManageShirtRequests'));
const ManageContactMessages = lazy(() => import('@/pages/admin/ManageContactMessages'));
const ManageLegionnaires = lazy(() => import('@/pages/admin/ManageLegionnaires'));
const ManageMysteryBox = lazy(() => import('@/pages/admin/ManageMysteryBox'));
const ManageReviews = lazy(() => import('@/pages/admin/ManageReviews'));
const ManageCoupons = lazy(() => import('@/pages/admin/ManageCoupons'));
const ManageFAQ = lazy(() => import('@/pages/admin/ManageFAQ'));
const SiteSettings = lazy(() => import('@/pages/admin/SiteSettings'));
const SearchAnalytics = lazy(() => import('@/pages/admin/SearchAnalytics'));
const AbandonedCarts = lazy(() => import('@/pages/admin/AbandonedCarts'));
const Automations = lazy(() => import('@/pages/admin/Automations'));
const SalesReport = lazy(() => import('@/pages/admin/SalesReport'));
const ManageHomeSections = lazy(() => import('@/pages/admin/ManageHomeSections'));
const ManageBanners = lazy(() => import('@/pages/admin/ManageBanners'));
const RecoverUploads = lazy(() => import('@/pages/admin/RecoverUploads'));
const ManageSizes = lazy(() => import('@/pages/admin/ManageSizes'));
const ManageCredits = lazy(() => import('@/pages/admin/ManageCredits'));

function Spinner() {
  return <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-brand-mist-dark border-t-brand-orange"></div>;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError } = useAuth();
  const location = useLocation();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white">
        <div className="text-center">
          <img src="/logo-navbar-dark.png" alt="JerseyLab" width="391" height="128" className="mx-auto mb-5 h-12 w-auto" />
          <Spinner />
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }
  }

  return (
    <AppErrorBoundary resetKey={location.pathname}>
    <Suspense fallback={<div className="fixed inset-0 flex items-center justify-center"><Spinner /></div>}>
    <Routes>
      {/* Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Public Routes with Main Layout */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/shirt/:id" element={<ShirtDetail />} />
        <Route path="/mystery-box" element={<MysteryBox />} />
        <Route path="/mystery-box/join/:groupId" element={<MysteryBoxJoin />} />
        <Route path="/review" element={<ReviewStart />} />
        <Route path="/review/:inviteId" element={<ReviewInvite />} />
        <Route path="/request-shirt" element={<RequestShirt />} />
        <Route path="/collections/:slug" element={<Collection />} />
        <Route path="/legal/terms" element={<LegalTerms />} />
        <Route path="/legal/privacy" element={<LegalPrivacy />} />
        <Route path="/legal/cookies" element={<LegalCookies />} />
        <Route path="/legal/shipping" element={<LegalShipping />} />
        <Route path="/legal/accessibility" element={<LegalAccessibility />} />
        <Route path="/legal/business" element={<LegalBusiness />} />
        <Route path="/faq" element={<FAQPage />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/size-guide" element={<SizeGuide />} />
        <Route path="/guides" element={<Guides />} />
        <Route path="/guides/:slug" element={<Guide />} />

        {/* Protected Customer Routes */}
        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* Inside the shop layout, so a mistyped link still has the header,
            the search and the footer to find a way back from. */}
        <Route path="*" element={<PageNotFound />} />
      </Route>

      {/* Admin Routes */}
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Dashboard />} />
          <Route path="/admin/add-shirt" element={<AddShirt />} />
          <Route path="/admin/bulk-import" element={<BulkImportShirts />} />
          <Route path="/admin/shirts" element={<ManageShirts />} />
          <Route path="/admin/edit-shirt/:id" element={<EditShirt />} />
          <Route path="/admin/requests" element={<ManageRequests />} />
          <Route path="/admin/shirt-requests" element={<ManageShirtRequests />} />
          {/* Screenshots live inside the reviews page now: the two are the
              same two sections of the home page. The old address keeps
              working. */}
          <Route path="/admin/chat-proofs" element={<Navigate to="/admin/reviews?tab=proofs" replace />} />
          <Route path="/admin/contact-messages" element={<ManageContactMessages />} />
          <Route path="/admin/legionnaires" element={<ManageLegionnaires />} />
          <Route path="/admin/mystery-box" element={<ManageMysteryBox />} />
          <Route path="/admin/reviews" element={<ManageReviews />} />
          <Route path="/admin/coupons" element={<ManageCoupons />} />
          <Route path="/admin/faq" element={<ManageFAQ />} />
          <Route path="/admin/banners" element={<ManageBanners />} />
          <Route path="/admin/settings" element={<SiteSettings />} />
          <Route path="/admin/search-analytics" element={<SearchAnalytics />} />
          <Route path="/admin/abandoned-carts" element={<AbandonedCarts />} />
          <Route path="/admin/automations" element={<Automations />} />
          <Route path="/admin/sales" element={<SalesReport />} />
          <Route path="/admin/home-sections" element={<ManageHomeSections />} />
          <Route path="/admin/recover-uploads" element={<RecoverUploads />} />
          <Route path="/admin/sizes" element={<ManageSizes />} />
          <Route path="/admin/credits" element={<ManageCredits />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
    </AppErrorBoundary>
  );
};

function App() {
  return (
    <AuthProvider>
        {/* The English site lives under /en, so every Link and every route
            below is written once and resolves to the right side (lib/i18n). */}
        <Router basename={isEn ? EN_PREFIX : undefined}>
          <ScrollToTop />
          <AuthenticatedApp />
          <AccessibilityMenu />
          {/* Counts visits and page views. No cookies and no personal data, so
              there is nothing to ask consent for; it reads route changes,
              which is why it sits inside the Router. */}
          <Analytics />
        </Router>
      <Toaster />
    </AuthProvider>
  )
}

export default App
