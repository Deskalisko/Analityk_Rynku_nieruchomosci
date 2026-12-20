import { AdminAiAnalyticsView } from '../features/admin/AdminAiAnalyticsView'
import { AdminRentReportsView } from '../features/admin/AdminRentReportsView'
import { AdminModerationView, AdminUsersView } from '../features/admin/AdminStarter'

export function AdminRentReportsPage() {
  return <AdminRentReportsView />
}

export function AdminAiAnalyticsPage() {
  return <AdminAiAnalyticsView />
}

export function AdminUsersPage() {
  return <AdminUsersView />
}

export function AdminModerationPage() {
  return <AdminModerationView />
}
