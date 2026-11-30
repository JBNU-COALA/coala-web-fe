import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { HelpTip } from './HelpTip'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { ctfInstanceHref } from '@/api/ctf'
import type { CtfInstance } from '@/api/ctfTypes'
import { LoadErrorState } from '@/components/ui/LoadErrorState'

export function CtfResourceState({ loading, error, retry }: { loading: boolean; error: string | null; retry: () => void }) {
  if (loading) return <LoadingSkeleton variant="cards" label="실습 자료를 불러오는 중..." />
  if (!error) return null
  return <LoadErrorState message={error} onRetry={retry} />
}

const EXPIRY_HELP = '시간이 지나면 자동 종료됩니다. 종료 시 실습 내용은 초기화됩니다.'

/** actionStart: 열기 버튼 왼쪽에 함께 놓을 버튼(예: 실습환경 종료). */
export function CtfInstancePanel({ instance, actionStart }: { instance: CtfInstance; actionStart?: ReactNode }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const raw = instance.expires_at
  const date = new Date(/Z$|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`)
  const seconds = Math.max(0, Math.ceil((date.getTime() - now) / 1000))
  const expired = Number.isFinite(seconds) && seconds === 0
  const href = ctfInstanceHref(instance)
  return <div className="ctf-instance-status">
    <strong className="ctf-instance-title">
      {instance.dry_run ? '개발 모드 · 실제 실습 환경 없음' : expired ? '만료된 실습 환경' : '실습 환경 실행 중'}
      {!instance.dry_run && <HelpTip text={EXPIRY_HELP} label="자동 종료 안내" />}
    </strong>
    <span>{Number.isFinite(seconds) ? `남은 시간 ${Math.floor(seconds / 60)}분 ${seconds % 60}초` : '만료 시간 확인 불가'}</span>
    {(actionStart || (!instance.dry_run && !expired && href)) && <div className="ctf-instance-actions">
      {actionStart}
      {!instance.dry_run && !expired && href && <a className="ctf-open-button" href={href} target="_blank" rel="noopener noreferrer"><Icon name="monitor-color" size={16} />실습 환경 열기<span className="sr-only">(새 탭)</span></a>}
    </div>}
    {!instance.dry_run && !expired && !href && instance.kind === 'tcp' && <code className="ctf-connection">{`nc ${instance.host} ${instance.port}`}</code>}
  </div>
}
