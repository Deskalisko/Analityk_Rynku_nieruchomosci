import { Suspense, lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ErrorBoundary } from './components/layout/ErrorBoundary'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { Card } from './components/ui/Card'
import { Spinner } from './components/ui/Spinner'
import { AuthProvider } from './context/AuthContext'
import { LanguageProvider } from './context/LanguageContext'
import { ThemeProvider } from './context/ThemeContext'
import { HomePage } from './pages/HomePage'

const LoginPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.LoginPage }))
)
const ProfilePage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.ProfilePage }))
)
const RegisterPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.RegisterPage }))
)
const ForgotPasswordPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.ForgotPasswordPage }))
)
const ResetPasswordPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.ResetPasswordPage }))
)
const AdminAiAnalyticsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminAiAnalyticsPage }))
)
const AdminModerationPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminModerationPage }))
)
const AdminRentReportsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminRentReportsPage }))
)
const AdminUsersPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminUsersPage }))
)
const MapPage = lazy(() =>
  import('./pages/ExplorePages').then((m) => ({ default: m.MapPage }))
)
const ValuationPage = lazy(() =>
  import('./pages/ExplorePages').then((m) => ({ default: m.ValuationPage }))
)
const ErrorPage = lazy(() =>
  import('./pages/ErrorPage').then((m) => ({ default: m.ErrorPage }))
)
const FavoritesPage = lazy(() =>
  import('./pages/ListingsPages').then((m) => ({ default: m.FavoritesPage }))
)
const ListingsPage = lazy(() =>
  import('./pages/ListingsPages').then((m) => ({ default: m.ListingsPage }))
)
const ListingDetailPage = lazy(() =>
  import('./pages/ListingsPages').then((m) => ({ default: m.ListingDetailPage }))
)
const MyListingsPage = lazy(() =>
  import('./pages/ListingsPages').then((m) => ({ default: m.MyListingsPage }))
)
const ListingFormPage = lazy(() =>
  import('./pages/ListingsPages').then((m) => ({ default: m.ListingFormPage }))
)
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
)

function PageRouteFallback() {
  return (
    <Card>
      <div style={{ padding: '1.5rem 0', display: 'grid', placeItems: 'center' }}>
        <Spinner />
      </div>
    </Card>
  )
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <Suspense fallback={<PageRouteFallback />}>
                <Routes>
                  <Route element={<AppLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/oferty" element={<ListingsPage />} />
                    <Route path="/oferty/:id" element={<ListingDetailPage />} />
                    <Route path="/mapa" element={<MapPage />} />
                    <Route path="/wycena" element={<ValuationPage />} />
                    <Route path="/logowanie" element={<LoginPage />} />
                    <Route path="/rejestracja" element={<RegisterPage />} />
                    <Route path="/odzyskiwanie-hasla" element={<ForgotPasswordPage />} />
                    <Route path="/reset-hasla" element={<ResetPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />

                    <Route element={<ProtectedRoute />}>
                      <Route path="/profil" element={<ProfilePage />} />
                      <Route path="/moje-ogloszenia" element={<MyListingsPage />} />
                      <Route path="/moje-ogloszenia/nowe" element={<ListingFormPage />} />
                      <Route path="/moje-ogloszenia/:id/edytuj" element={<ListingFormPage />} />
                      <Route path="/ulubione" element={<FavoritesPage />} />
                    </Route>

                    <Route element={<ProtectedRoute requireAdmin />}>
                      <Route
                        path="/admin/zgloszenia-czynszu"
                        element={<AdminRentReportsPage />}
                      />
                      <Route path="/admin/analiza-ai" element={<AdminAiAnalyticsPage />} />
                      <Route path="/admin/uzytkownicy" element={<AdminUsersPage />} />
                      <Route path="/admin/moderacja" element={<AdminModerationPage />} />
                    </Route>

                    <Route path="/blad/:code" element={<ErrorPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  )
}

export default App
