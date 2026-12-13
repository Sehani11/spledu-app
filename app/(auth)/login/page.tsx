import { Suspense } from 'react'
import { LoginForm } from '@/components/auth/LoginForm'

const LoginPage = () => (
  <Suspense>
    <LoginForm />
  </Suspense>
)

export default LoginPage
