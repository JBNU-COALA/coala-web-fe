import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import client from '../../shared/api/client'
import { featureError } from '../../shared/api/featureError'
import { useAuth } from '../../shared/auth/AuthContext'
import { useApiResource } from '../../shared/hooks/useApiResource'
import { Icon } from '../../shared/ui/Icon'

type JupyterStatus = { launchUrl?: string }

async function getJupyterStatus(signal: AbortSignal) {
  return (await client.get<JupyterStatus>('/api/education/jupyter/status', { signal })).data
}

export function JupyterPage() {
  const location = useLocation()
  const { isLoggedIn } = useAuth()
  const [revision, setRevision] = useState(0)
  const [connecting, setConnecting] = useState(false)
  const [authorizeError, setAuthorizeError] = useState('')
  const status = useApiResource(getJupyterStatus, revision)
  const params = new URLSearchParams(location.search)
  const isAuthorization = params.has('state')
  const launchUrl = status.data?.launchUrl

  async function authorize() {
    if (!launchUrl) return
    setConnecting(true)
    setAuthorizeError('')
    try {
      const { data } = await client.post<{ callbackUrl: string }>('/api/education/jupyter/authorize', {
        clientId: params.get('client_id'),
        redirectUri: params.get('redirect_uri'),
        responseType: params.get('response_type'),
        state: params.get('state'),
        codeChallenge: params.get('code_challenge'),
        codeChallengeMethod: params.get('code_challenge_method'),
      })
      const target = new URL(data.callbackUrl)
      if (target.protocol !== 'https:' || target.origin !== new URL(launchUrl).origin
        || target.username || target.password || target.pathname !== '/hub/oauth_callback') {
        throw new Error('잘못된 노트북 연결 주소')
      }
      window.location.replace(target.href)
    } catch (error) {
      setAuthorizeError(featureError(error))
      setConnecting(false)
    }
  }

  let description = '인증된 COALA 회원은 개인 JupyterLab을 계정당 하나씩 실행할 수 있습니다.'
  if (status.loading) description = 'Jupyter 서버 연결 상태를 확인하는 중입니다.'
  else if (status.error) description = status.error
  else if (!launchUrl) description = 'Jupyter 서버 연결이 완료되면 실행할 수 있습니다.'

  return <section className="education-empty" aria-labelledby="jupyter-workspace-heading">
    <span className="education-empty-symbol"><Icon name="file" size={24} /></span>
    <h2 id="jupyter-workspace-heading">내 실습 노트북</h2>
    <p id="jupyter-workspace-status" role={status.error ? 'alert' : 'status'}>{description}</p>
    <div className="education-empty-action">
      {!launchUrl ? <>
        <button className="education-button is-primary" type="button" aria-describedby="jupyter-workspace-status" disabled>JupyterLab 실행</button>
        <button className="education-button" type="button" disabled={status.loading} onClick={() => setRevision((value) => value + 1)}>상태 다시 확인</button>
      </> : !isLoggedIn
        ? <Link className="education-button is-primary" to="/login" state={{ from: location }}>COALA 로그인</Link>
        : isAuthorization
          ? <button className="education-button is-primary" onClick={() => void authorize()} disabled={connecting}>
            {connecting ? '연결 중...' : '노트북으로 계속'}
          </button>
          : <a className="education-button is-primary" href={launchUrl}>JupyterLab 실행</a>}
    </div>
    {authorizeError && <p className="education-message" role="alert">{authorizeError}</p>}
  </section>
}
