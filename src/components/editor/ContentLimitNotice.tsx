import { useEffect, useState } from 'react'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

export function ContentLimitNotice({ length, limit }: { length: number; limit: number }) {
  const exceeded = length > limit
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(exceeded) }, [exceeded])
  return <ConfirmDialog open={open} title="글자 수를 초과했습니다" description={`본문은 최대 ${limit.toLocaleString('ko-KR')}자까지 작성할 수 있습니다. 현재 ${length.toLocaleString('ko-KR')}자로, ${(length - limit).toLocaleString('ko-KR')}자를 줄여야 게시할 수 있습니다.`} confirmLabel="확인" cancelLabel="닫기" hideCancel onConfirm={() => setOpen(false)} onCancel={() => setOpen(false)} />
}
