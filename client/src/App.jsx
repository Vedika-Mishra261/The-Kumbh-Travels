import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout.jsx';
import HomePage from './pages/public/HomePage.jsx';
import PackagesPage from './pages/public/PackagesPage.jsx';
import ContactPage from './pages/public/ContactPage.jsx';
import WishlistPage from './pages/public/WishlistPage.jsx';
import MyEnquiriesPage from './pages/dashboard/MyEnquiriesPage.jsx';
import AdminEnquiriesPage from './pages/admin/AdminEnquiriesPage.jsx';
import AdminReviewsPage from './pages/admin/AdminReviewsPage.jsx';
import PackageDetailsPage from './pages/public/PackageDetailsPage.jsx';
import HotelsPage from './pages/public/HotelsPage.jsx';
import HotelDetailsPage from './pages/public/HotelDetailsPage.jsx';
import TransportPage from './pages/public/TransportPage.jsx';
import SelectionPage from './pages/public/SelectionPage.jsx';
import BookingCheckoutPage from './pages/booking/BookingCheckoutPage.jsx';
import BookingDetailsPage from './pages/booking/BookingDetailsPage.jsx';
import MyBookingsPage from './pages/booking/MyBookingsPage.jsx';
import AdminBookingsPage from './pages/admin/AdminBookingsPage.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/auth/ResetPasswordPage.jsx';
import DashboardPage from './pages/dashboard/DashboardPage.jsx';
import AdminPackagesPage from './pages/admin/AdminPackagesPage.jsx';
import AdminInventoryPage from './pages/admin/AdminInventoryPage.jsx';
import AdminTransportPage from './pages/admin/transport/AdminTransportPage.jsx';
import { ProtectedRoute, AdminRoute, GuestRoute } from './routes/guards.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/packages/:slug" element={<PackageDetailsPage />} />
        <Route path="/accommodation" element={<HotelsPage />} />
        <Route path="/accommodation/:slug" element={<HotelDetailsPage />} />
        <Route path="/transport" element={<TransportPage />} />
        <Route path="/selection" element={<SelectionPage />} />
        <Route path="/contact" element={<ContactPage />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/checkout" element={<BookingCheckoutPage />} />
          <Route path="/my-bookings" element={<MyBookingsPage />} />
          <Route path="/bookings/:id" element={<BookingDetailsPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/my-enquiries" element={<MyEnquiriesPage />} />
        </Route>

        <Route element={<AdminRoute />}>
          <Route path="/admin/packages" element={<AdminPackagesPage />} />
          <Route path="/admin/inventory" element={<AdminInventoryPage />} />
          <Route path="/admin/transport" element={<AdminTransportPage />} />
          <Route path="/admin/bookings" element={<AdminBookingsPage />} />
          <Route path="/admin/enquiries" element={<AdminEnquiriesPage />} />
          <Route path="/admin/reviews" element={<AdminReviewsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
