import client, { refreshAuthToken } from './client'

export type LoginRequest = {
  email: string
  password: string
}

export type SignupRequest = {
  consents: {
    termsAccepted: boolean
    requiredPrivacyAccepted: boolean
    optionalPrivacyAccepted: boolean
    documentVersion: string
  }
  email: string
  password: string
  name: string
  nickname?: string
  birthDate?: string
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY'
  department?: string
  lab?: string
  studentId: string
  grade: number
  githubId: string
  linkedinUrl?: string
  academicStatus: 'PROFESSOR' | 'ASSISTANT' | 'ENROLLED' | 'ON_LEAVE' | 'GRADUATED' | 'GENERAL'
}

export type UserData = {
  consentRequired?: boolean
  id: number
  email: string
  name: string
  nickname: string | null
  birthDate: string | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY' | null
  department: string
  lab: string | null
  studentId: string
  grade: number | null
  baekjoonId?: string | null
  githubId: string | null
  linkedinUrl: string | null
  academicStatus: 'PROFESSOR' | 'ASSISTANT' | 'ENROLLED' | 'ON_LEAVE' | 'GRADUATED' | 'GENERAL'
  verified: boolean
  role?: 'USER' | 'STAFF' | 'SUPER_ADMIN' | 'ADMIN' | 'ROLE_USER' | 'ROLE_ADMIN' | string
  createdAt: string
  updatedAt: string
}

export type AuthResponse = {
  consentRequired?: boolean
  accessToken: string
  refreshToken: string
  tokenType: string
  user: UserData
}

export type EmailVerificationResponse = {
  email: string
  verified: boolean
  message: string
}

export type PasswordResetRequest = {
  email: string
}

export type PasswordResetConfirmRequest = {
  email: string
  code: string
  newPassword: string
}

export const authApi = {
  consentStatus: () => client.get<{ documentVersion: string; consentRequired: boolean }>('/api/auth/consents').then(r => r.data),
  reconfirmConsent: (consents: SignupRequest['consents']) => client.post('/api/auth/consents', consents).then(() => undefined),
  login: (data: LoginRequest) =>
    client.post<AuthResponse>('/api/auth/login', data).then((r) => r.data),

  signup: (data: SignupRequest) =>
    client.post<EmailVerificationResponse>('/api/auth/signup', data).then((r) => r.data),

  resendEmailVerification: (email: string) =>
    client
      .post<EmailVerificationResponse>('/api/auth/email-verification/resend', { email })
      .then((r) => r.data),

  confirmEmailVerification: (email: string, code: string) =>
    client
      .post<EmailVerificationResponse>('/api/auth/email-verification/confirm', { email, code })
      .then((r) => r.data),

  requestPasswordReset: (data: PasswordResetRequest) =>
    client
      .post<EmailVerificationResponse>('/api/auth/password-reset/request', data)
      .then((r) => r.data),

  confirmPasswordReset: (data: PasswordResetConfirmRequest) =>
    client
      .post<EmailVerificationResponse>('/api/auth/password-reset/confirm', data)
      .then((r) => r.data),

  logout: () => client.post('/api/auth/logout'),

  refresh: refreshAuthToken,
}
