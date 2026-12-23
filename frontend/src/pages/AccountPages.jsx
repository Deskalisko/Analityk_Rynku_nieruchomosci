import { LoginView } from '../features/auth/LoginView'
import { ForgotPasswordView, ResetPasswordView } from '../features/auth/PasswordRecoveryViews'
import { RegisterView } from '../features/auth/RegisterView'
import { ProfileView } from '../features/profile/ProfileView'

export function LoginPage() {
  return <LoginView />
}

export function RegisterPage() {
  return <RegisterView />
}

export function ForgotPasswordPage() {
  return <ForgotPasswordView />
}

export function ResetPasswordPage() {
  return <ResetPasswordView />
}

export function ProfilePage() {
  return <ProfileView />
}
