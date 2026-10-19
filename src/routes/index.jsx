import { Routes, Route } from 'react-router-dom'
import CustomerLayout from '../layouts/CustomerLayout.jsx'
import AdminLayout from '../layouts/AdminLayout.jsx'
import { RequireAuth, RequireRole } from '../components/guards/Guards.jsx'

import HomePage from '../pages/customer/HomePage.jsx'
import ProductsPage from '../pages/customer/ProductsPage.jsx'
import ProductDetailsPage from '../pages/customer/ProductDetailsPage.jsx'
import QuotationCartPage from '../pages/customer/QuotationCartPage.jsx'
import RequestQuotationPage from '../pages/customer/RequestQuotationPage.jsx'
import QuotationDetailsPage from '../pages/customer/QuotationDetailsPage.jsx'
import MyQuotationsPage from '../pages/customer/MyQuotationsPage.jsx'
import ReserveOrderPage from '../pages/customer/ReserveOrderPage.jsx'
import MyReservationsPage from '../pages/customer/MyReservationsPage.jsx'
import ReservationDetailsPage from '../pages/customer/ReservationDetailsPage.jsx'
import OrderHistoryPage from '../pages/customer/OrderHistoryPage.jsx'
import StoreLocationPage from '../pages/customer/StoreLocationPage.jsx'
import LoginPage from '../pages/customer/LoginPage.jsx'
import RegisterPage from '../pages/customer/RegisterPage.jsx'
import ForgotPasswordPage from '../pages/customer/ForgotPasswordPage.jsx'
import ProfilePage from '../pages/customer/ProfilePage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'

import AdminDashboardPage from '../pages/admin/AdminDashboardPage.jsx'
import AdminProductsPage from '../pages/admin/AdminProductsPage.jsx'
import AdminProductFormPage from '../pages/admin/AdminProductFormPage.jsx'
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage.jsx'
import AdminInventoryPage from '../pages/admin/AdminInventoryPage.jsx'
import AdminStockMovementsPage from '../pages/admin/AdminStockMovementsPage.jsx'
import AdminQuotationsPage from '../pages/admin/AdminQuotationsPage.jsx'
import AdminQuotationDetailsPage from '../pages/admin/AdminQuotationDetailsPage.jsx'
import AdminReservationsPage from '../pages/admin/AdminReservationsPage.jsx'
import AdminReservationDetailsPage from '../pages/admin/AdminReservationDetailsPage.jsx'
import AdminCustomersPage from '../pages/admin/AdminCustomersPage.jsx'
import AdminReportsPage from '../pages/admin/AdminReportsPage.jsx'
import AdminAuditLogsPage from '../pages/admin/AdminAuditLogsPage.jsx'
import AdminSettingsPage from '../pages/admin/AdminSettingsPage.jsx'

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<CustomerLayout />}>
        <Route index element={<HomePage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/:id" element={<ProductDetailsPage />} />
        <Route path="cart" element={<QuotationCartPage />} />
        <Route path="quotation/request" element={<RequireAuth><RequestQuotationPage /></RequireAuth>} />
        <Route path="quotation/:id" element={<RequireAuth><QuotationDetailsPage /></RequireAuth>} />
        <Route path="my-quotations" element={<RequireAuth><MyQuotationsPage /></RequireAuth>} />
        <Route path="reserve/checkout" element={<RequireAuth><ReserveOrderPage /></RequireAuth>} />
        <Route path="my-reservations" element={<RequireAuth><MyReservationsPage /></RequireAuth>} />
        <Route path="reservations/:id" element={<RequireAuth><ReservationDetailsPage /></RequireAuth>} />
        <Route path="history" element={<RequireAuth><OrderHistoryPage /></RequireAuth>} />
        <Route path="store-location" element={<StoreLocationPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
      </Route>

      <Route
        path="/admin"
        element={
          <RequireRole roles={['admin', 'staff']}>
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="products" element={<AdminProductsPage />} />
        <Route path="products/new" element={<AdminProductFormPage />} />
        <Route path="products/:id/edit" element={<AdminProductFormPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="inventory/movements" element={<AdminStockMovementsPage />} />
        <Route path="quotations" element={<AdminQuotationsPage />} />
        <Route path="quotations/:id" element={<AdminQuotationDetailsPage />} />
        <Route path="reservations" element={<AdminReservationsPage />} />
        <Route path="reservations/:id" element={<AdminReservationDetailsPage />} />
        <Route path="customers" element={<AdminCustomersPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
