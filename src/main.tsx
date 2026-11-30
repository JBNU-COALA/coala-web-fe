import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './lib/posthog.ts'
import './index.css'
import App from './app/App.tsx'
import { AuthProvider } from './auth/AuthContext.tsx'
import { AnalyticsTracker } from './lib/analytics/AnalyticsTracker'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AnalyticsTracker />
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
