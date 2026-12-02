import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import client from '@/api/client'
import { featureError } from '@/api/featureError'
import { notebookHref, notifyNotebookChanged, useNotebookSession, type NotebookSession } from '@/api/notebook'
import { useAuth } from '@/auth/AuthContext'
import { useApiResource } from '@/hooks/useApiResource'
import { NotebookStopControl } from '@/components/widgets/NotebookStopControl'
import { NotebookGpuPanel } from './NotebookGpuPanel'
import './jupyter-workspace.css'

type JupyterStatus = { available: boolean }
async function getJupyterStatus(signal: AbortSignal) {
  return (await client.get<JupyterStatus>('/jupyter/api/status', { signal })).data
}

export function JupyterPage() {
  const location = useLocation()
  const { isLoggedIn, user } = useAuth()
  const [revision, setRevision] = useState(0)
  const [connecting, setConnecting] = useState(false)
  const [launchError, setLaunchError] = useState('')
  const launchRequest = useRef<AbortController | null>(null)
  const status = useApiResource(getJupyterStatus, revision)
  const available = status.data?.available === true
  const session = useNotebookSession(isLoggedIn && user?.verified ? user.id : undefined)
  const href = notebookHref(session)

  useEffect(() => {
    setConnecting(false)
    setLaunchError('')
    return () => {
      launchRequest.current?.abort()
      launchRequest.current = null
    }
  }, [user?.id])

  async function launch() {
    if (!available || launchRequest.current) return
    const request = new AbortController()
    launchRequest.current = request
    setConnecting(true)
    setLaunchError('')
    try {
      for (let attempt = 0; attempt < 45 && !request.signal.aborted; attempt += 1) {
        const { data } = await client.post<NotebookSession>('/jupyter/api/session', null, { signal: request.signal })
        if (request.signal.aborted) return
        if (attempt === 0) notifyNotebookChanged()
        if (data.state === 'ready') {
          const target = notebookHref(data)
          if (!target) throw new Error('잘못된 노트북 연결 주소')
          window.location.assign(target)
          return
        }
        await new Promise((resolve) => window.setTimeout(resolve, 3000))
      }
      if (!request.signal.aborted) setLaunchError('노트북이 아직 시작 중입니다. 잠시 후 실행 버튼을 다시 눌러주세요.')
    } catch (error) {
      if (!request.signal.aborted) setLaunchError(featureError(error))
    } finally {
      if (launchRequest.current === request) launchRequest.current = null
      if (!request.signal.aborted) setConnecting(false)
    }
  }

  let description = '인증된 COALA 회원은 개인 JupyterLab을 계정당 하나씩 실행할 수 있습니다.'
  if (status.loading) description = 'Jupyter 서버 연결 상태를 확인하는 중입니다.'
  else if (status.error) description = status.error
  else if (!available) description = 'Jupyter 서버 연결이 완료되면 실행할 수 있습니다.'

  return <><section className={`education-empty jupyter-workspace${connecting ? ' is-connecting' : ''}`} aria-labelledby="jupyter-workspace-heading">
    <div className="jupyter-brand"><img src="/coala-jupyter.png" alt="" /><span>COALA <span>×</span> Jupyter</span></div>
    <span className="jupyter-eyebrow">나만의 코딩 워크스페이스</span>
    <h2 id="jupyter-workspace-heading">내 실습 노트북</h2>
    <p className="jupyter-intro">아이디어를 코드로, 코드에서 새로운 발견으로.</p>
    <p id="jupyter-workspace-status" role={status.error ? 'alert' : 'status'}>{description}</p>
    {new URLSearchParams(location.search).get('session') === 'expired' && !href
      && <p>이전 노트북이 종료됐습니다. 실행 버튼을 눌러 다시 열 수 있습니다.</p>}
    <div className="education-empty-action jupyter-page-actions">
      {!available ? <>
        <button className="education-button is-primary" type="button" aria-describedby="jupyter-workspace-status" disabled>JupyterLab 실행</button>
        <button className="education-button" type="button" disabled={status.loading} onClick={() => setRevision((value) => value + 1)}>상태 다시 확인</button>
      </> : !isLoggedIn
        ? <Link className="education-button is-primary" to="/login" state={{ from: location }}>JupyterLab 실행</Link>
        : href
          ? <a className="education-button is-primary" href={href} rel="noreferrer">JupyterLab 열기</a>
          : <button className="education-button is-primary" type="button" onClick={() => void launch()} disabled={connecting || session?.state === 'stopping'}>
            {connecting ? '노트북 시작 중…' : 'JupyterLab 실행'}
          </button>}
      {session && <NotebookStopControl state={session.state} className="education-button" onStop={() => {
        launchRequest.current?.abort()
        launchRequest.current = null
        setConnecting(false)
      }} />}
    </div>
    {launchError && <p className="education-message" role="alert">{launchError}</p>}
    <div className="jupyter-features"><span><strong>01</strong>브라우저에서 바로 실습</span><span><strong>02</strong>내 계정의 개인 공간</span><span><strong>03</strong>JupyterLab 작업 환경</span></div>
  </section>{isLoggedIn && user?.verified && <NotebookGpuPanel key={user.id} href={href} />}</>
}
