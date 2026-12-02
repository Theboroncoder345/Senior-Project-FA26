import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import HomePage from './pages/HomePage'
import ListingPage from './pages/ListingPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import BookingsPage from './pages/BookingsPage'
import HostDashboardPage from './pages/HostDashboardPage'
import NewListingPage from './pages/NewListingPage'
import SavedPage from './pages/SavedPage'
import ProfilePage from './pages/ProfilePage'
import Navbar from './components/Navbar'
import { hasAccessToken } from './api/client'
import { useApiResource } from './api/useApiResource'

const DEV_ACCOUNT = { data: null, loading: false, error: null, reload: () => {} }

function ProtectedRoutes() {
  const signedIn = hasAccessToken()
  const account = useApiResource(signedIn ? '/auth/me' : null)
  // In dev mode allow skip-login bypass through all protected routes
  if (!signedIn) {
    if (import.meta.env.DEV) return <Outlet context={DEV_ACCOUNT} />
    return <Navigate to="/login" replace />
  }
  if (account.loading || account.error) return (
    <>
      <Navbar accountResource={account} />
      <main>
        {account.loading
          ? <p role="status">Loading your account…</p>
          : <p role="alert">{account.error.message} <button onClick={account.reload}>Try again</button></p>}
      </main>
    </>
  )
  return <Outlet context={account} />
}

function App() {
  return (
    <Routes>
      <Route path="/login"            element={<LoginPage />} />
      <Route path="/signup"           element={<SignupPage />} />
      <Route path="/forgot-password"  element={<ForgotPasswordPage />} />
      <Route path="/home"             element={<HomePage />} />
      <Route path="/listing/:id"      element={<ListingPage />} />
      <Route element={<ProtectedRoutes />}>
        <Route path="/bookings"         element={<BookingsPage />} />
        <Route path="/saved"            element={<SavedPage />} />
        <Route path="/profile"          element={<ProfilePage />} />
        <Route path="/host"             element={<HostDashboardPage />} />
        <Route path="/listings/new"     element={<NewListingPage />} />
      </Route>
      <Route path="*"                 element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App
