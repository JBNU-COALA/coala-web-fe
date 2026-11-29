type RecruitCapacityGaugeProps = {
  current: number
  max: number
}

/** 모집 인원이 얼마나 찼는지와 남은 자리를 한 줄 게이지로 보여준다. */
export function RecruitCapacityGauge({ current, max }: RecruitCapacityGaugeProps) {
  const safeMax = Math.max(0, max)
  const filled = Math.min(Math.max(0, current), safeMax)
  const remaining = safeMax - filled
  const percent = safeMax ? Math.round((filled / safeMax) * 100) : 0
  const label = remaining > 0 ? `${remaining}자리 남음` : '정원 마감'
  return (
    <span className="recruit-capacity">
      <span className="recruit-capacity-track" role="meter" aria-valuemin={0} aria-valuemax={safeMax} aria-valuenow={filled}
        aria-label={`모집 인원 ${filled}/${safeMax}명, ${label}`}>
        <span className="recruit-capacity-fill" style={{ transform: `scaleX(${percent / 100})` }} />
      </span>
      <span className="recruit-capacity-text" aria-hidden="true">{filled}/{safeMax}명</span>
    </span>
  )
}
