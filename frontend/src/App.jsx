import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ErrorBoundary } from './components/layout/ErrorBoundary'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { LanguageProvider } from './context/LanguageContext'
import { ThemeProvider } from './context/ThemeContext'
import { LoginPage, ProfilePage, RegisterPage } from './pages/AccountPages'
import {
  AdminAiAnalyticsPage,
  AdminModerationPage,
  AdminRentReportsPage,
  AdminUsersPage,
} from './pages/AdminPages'
import { MapPage, ValuationPage } from './pages/ExplorePages'
import { ErrorPage } from './pages/ErrorPage'
import { HomePage } from './pages/HomePage'
import { FavoritesPage, ListingsPage, MyListingsPage } from './pages/ListingsPages'
import { NotFoundPage } from './pages/NotFoundPage'

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/oferty" element={<ListingsPage />} />
                  <Route path="/mapa" element={<MapPage />} />
                  <Route path="/wycena" element={<ValuationPage />} />
                  <Route path="/logowanie" element={<LoginPage />} />
                  <Route path="/rejestracja" element={<RegisterPage />} />

                  <Route element={<ProtectedRoute />}>
                    <Route path="/profil" element={<ProfilePage />} />
                    <Route path="/moje-ogloszenia" element={<MyListingsPage />} />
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
            </ErrorBoundary>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  )
}

export default App
