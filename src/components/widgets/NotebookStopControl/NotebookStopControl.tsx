import { useState } from 'react'
import client from '@/api/client'
import { featureError } from '@/api/featureError'
import { notifyNotebookChanged, type NotebookSession } from '@/api/notebook'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

export function NotebookStopControl({ state, className, onStop }: {
  state: NotebookSession['state']
  className?: string
  onStop?: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (state === 'stopped') return null
  const stopping = state === 'stopping' || busy

  async function stop() {
    if (stopping) return
    setConfirm(false)
    setError('')
    setBusy(true)
    onStop?.()
    try {
      await client.delete('/jupyter/api/session')
      notifyNotebookChanged()
    } catch (reason) {
      setError(featureError(reason))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <button type="button" className={className} disabled={stopping} onClick={() => setConfirm(true)}>
      {stopping ? '종료 중…' : '노트북 종료'}
    </button>
    <ConfirmDialog open={confirm} title="노트북을 종료할까요?"
      description="실행 중인 커널은 종료됩니다. 저장한 파일은 다시 열 수 있습니다."
      confirmLabel="노트북 종료" cancelLabel="계속 사용" onConfirm={() => void stop()} onCancel={() => setConfirm(false)} />
    {error && <p role="alert">{error}</p>}
  </>
}
