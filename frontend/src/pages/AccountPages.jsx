import { LoginFeatureView, RegisterFeatureView } from '../features/auth/AuthStarter'
import { ProfileFeatureView } from '../features/profile/ProfileStarter'

export function LoginPage() {
  return <LoginFeatureView />
}

export function RegisterPage() {
  return <RegisterFeatureView />
}

export function ProfilePage() {
  return <ProfileFeatureView />
}
