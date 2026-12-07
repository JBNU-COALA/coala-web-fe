import { useState } from 'react'
import { CommunityBanner } from '@/components/layout/CommunityBanner'
import './clubroom.css'

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export function weekDays(value: string) {
  const date = new Date(`${value}T12:00:00`)
  date.setDate(date.getDate() - (date.getDay() + 6) % 7)
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date)
    day.setDate(day.getDate() + index)
    return day
  })
}
const slots = Array.from({ length: 48 }, (_, i) => i * 30)
const timeLabel = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

export function ClubroomPage() {
  const today = dateKey(new Date())
  const [date, setDate] = useState(today)
  const [selection, setSelection] = useState<{ date: string; start: number; end: number } | null>(null)
  const days = weekDays(date)
  const moveWeek = (offset: number) => {
    const next = new Date(`${date}T12:00:00`)
    next.setDate(next.getDate() + offset * 7)
    setDate(dateKey(next))
  }
  return <section className="clubroom-page">
    <CommunityBanner title="동아리실 예약" description="함께 공부하고 모이는 공간, 코알라 동아리실" tone="service" headingLevel={1} />
    <div className="clubroom-content">
      <div className="clubroom-notice" role="status"><strong>예약 서비스 준비 중</strong><span>예약 서버 연결 전입니다. 시간 선택을 미리 살펴볼 수 있으며, 실제 예약 현황 조회와 신청은 아직 지원하지 않습니다.</span></div>
      <div className="clubroom-toolbar">
        <div><h2>{days[0].getFullYear()}년 {days[0].getMonth() + 1}월</h2><p>{dateKey(days[0])} — {dateKey(days[6])}</p></div>
        <div className="clubroom-controls"><label>날짜 선택<input type="date" value={date} onChange={event => { if (event.target.value) setDate(event.target.value) }} /></label><button type="button" onClick={() => setDate(today)}>오늘</button><button type="button" aria-label="이전 주" onClick={() => moveWeek(-1)}>〈</button><button type="button" aria-label="다음 주" onClick={() => moveWeek(1)}>〉</button></div>
      </div>
      <div className="clubroom-legend"><span>30분 단위 선택</span><span>운영 시간은 추후 안내됩니다.</span><span><i />선택한 시간</span></div>
      <div className="clubroom-calendar" tabIndex={0} role="region" aria-label="동아리실 주간 시간표, 가로 및 세로 스크롤 가능">
        <table><caption className="clubroom-sr-only">예약 현황 미연결 · 시간 선택 미리보기</caption><thead><tr><th scope="col">시간</th>{days.map(day => <th scope="col" key={dateKey(day)} aria-current={dateKey(day) === today ? 'date' : undefined}><span>{day.toLocaleDateString('ko-KR', { weekday: 'short' })}</span><strong>{day.getDate()}</strong></th>)}</tr></thead>
          <tbody>{slots.map(start => <tr key={start}><th scope="row">{timeLabel(start)}</th>{days.map(day => {
            const key = dateKey(day)
            const past = new Date(`${key}T${timeLabel(start)}:00`).getTime() <= Date.now()
            const selected = selection?.date === key && start >= selection.start && start < selection.end
            return <td key={key}><button type="button" disabled={past} aria-pressed={selected} aria-label={`${key} ${timeLabel(start)} 시간 선택`} onClick={() => setSelection({ date: key, start, end: start + 30 })}>{selected ? '선택' : <span aria-hidden="true">·</span>}</button></td>
          })}</tr>)}</tbody></table>
      </div>
      {selection ? <form className="clubroom-form" onSubmit={event => event.preventDefault()} aria-label="예약 정보">
        <div className="clubroom-form-title"><div><h2>예약 정보</h2><p>{selection.date} · {timeLabel(selection.start)} 시작</p></div><button type="button" onClick={() => setSelection(null)}>선택 해제</button></div>
        <div className="clubroom-fields"><label>종료 시간<select value={selection.end} onChange={event => setSelection({ ...selection, end: Number(event.target.value) })}>{slots.filter(slot => slot >= selection.start).map(slot => <option key={slot} value={slot + 30}>{timeLabel(slot + 30)}</option>)}</select></label><label>이용 인원<input type="number" min={1} placeholder="인원 입력" required /></label><label className="clubroom-purpose">이용 목적<input maxLength={100} placeholder="예: 알고리즘 스터디, 팀 회의" required /></label></div>
        <div className="clubroom-form-footer"><p>서버 연결 후 예약 가능 여부를 확인하고 신청할 수 있습니다.</p><button type="submit" disabled>예약 신청 준비 중</button></div>
      </form> : <p className="clubroom-hint">시간표에서 원하는 시간을 선택하면 예약 입력 화면이 표시됩니다.</p>}
    </div>
  </section>
}
