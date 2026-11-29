import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../shared/api/client'
import { featureError } from '../../shared/api/featureError'
import './interest-settings.css'

type Settings = { enabled: boolean; keywords: string[]; categories: string[]; includeLab: boolean }
const categories = { news: '학과 소식', contest: '대회', lab: '연구실', resource: '자료·교육' }
export function InterestSettings() {
  const [settings, setSettings] = useState<Settings>()
  const [keywords, setKeywords] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    client.get<Settings>('/api/notifications/interests', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setSettings(data); setKeywords(data.keywords.join(', ')); setError('') }
    }).catch(() => { if (!controller.signal.aborted) setError('관심정보 설정을 불러오지 못했습니다.') })
    return () => controller.abort()
  }, [revision])
  const save = async () => {
    if (!settings || busy) return
    const words = [...new Set(keywords.split(/[,\n]/).map(s => s.trim()).filter(Boolean))]
    if (words.length > 20 || words.some(s => s.length < 2 || s.length > 40)) { setError('관심 키워드는 2~40자씩, 최대 20개까지 입력해 주세요.'); return }
    if (settings.enabled && !words.length && !settings.categories.length && !settings.includeLab) { setError('관심 키워드나 분야를 하나 이상 선택해 주세요.'); return }
    setBusy(true); setError(''); setSaved(false)
    try { const { data } = await client.put<Settings>('/api/notifications/interests', { ...settings, keywords: words }); setSettings(data); setSaved(true) }
    catch (e) { setError(featureError(e)) }
    finally { setBusy(false) }
  }
  return <section className="profile-section-card interest-settings" aria-labelledby="interest-settings-title">
    <h3 id="interest-settings-title" className="profile-section-title">관심정보 알림</h3>
    <p>선택한 관심사와 관련된 새 정보가 공유되면 사이트 알림으로 알려드려요. 수집 에이전트가 가져온 정보에도 같은 설정을 적용합니다.</p>
    {error && <p role="alert">{error}{!settings && <button type="button" onClick={() => setRevision(n => n + 1)}>다시 불러오기</button>}</p>}
    {settings ? <form onSubmit={e => { e.preventDefault(); void save() }}>
      <label className="interest-toggle"><input type="checkbox" checked={settings.enabled} onChange={e => { setSettings({ ...settings, enabled: e.target.checked }); setSaved(false) }} />관심정보 알림 받기</label>
      <label>관심 키워드<textarea rows={2} maxLength={1000} placeholder="예: 인공지능, 보안, 장학금" value={keywords} onChange={e => { setKeywords(e.target.value); setSaved(false) }} /></label>
      <small>쉼표로 구분해 주세요. 인공지능·AI처럼 알려진 유사 표현도 함께 찾습니다.</small>
      <fieldset><legend>알림을 받을 분야</legend><div className="interest-categories">{Object.entries(categories).map(([id, label]) => <label key={id}><input type="checkbox" checked={settings.categories.includes(id)} onChange={e => { setSettings({ ...settings, categories: e.target.checked ? [...settings.categories, id] : settings.categories.filter(c => c !== id) }); setSaved(false) }} />{label}</label>)}</div></fieldset>
      <small>분야를 선택하면 해당 분야 안에서 키워드를 찾습니다. 분야만 선택하면 그 분야의 새 정보를 받습니다.</small>
      <label className="interest-toggle"><input type="checkbox" checked={settings.includeLab} onChange={e => { setSettings({ ...settings, includeLab: e.target.checked }); setSaved(false) }} />내 프로필에 등록한 연구실도 관심 키워드에 포함</label>
      <button className="education-button" type="submit" disabled={busy}>{busy ? '저장 중...' : '알림 설정 저장'}</button>
      {saved && <p role="status">저장했습니다. 이후 등록되는 새 정보부터 적용됩니다.</p>}
    </form> : !error && <p role="status">설정을 불러오는 중...</p>}
    <nav className="profile-learning-links" aria-label="내 학습 활동"><Link to="/education/hacking/instances">내 실습 환경</Link><Link to="/education/algorithms/submissions">내 알고리즘 제출</Link></nav>
  </section>
}
