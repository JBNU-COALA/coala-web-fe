import { Link, useLocation } from 'react-router-dom'
import './public-header.css'

const NAV_LINKS = [
  { to: '/portal', label: 'HOME' },
  { to: '/about/management', label: 'STAFF' },
  { to: '/recruiting', label: 'RECRUITING' },
] as const

type PublicHeaderProps = {
  /** 소개 홈(jungle)과 리크루팅 페이지는 각자의 테마 클래스를 쓴다. */
  variant: 'jungle' | 'recruiting'
}

/** 로그인 전 공개 페이지 상단: 로고와 HOME · STAFF · RECRUITING 메뉴. */
export function PublicHeader({ variant }: PublicHeaderProps) {
  const { pathname } = useLocation()
  const isJungle = variant === 'jungle'
  return (
    <header className={isJungle ? 'jungle-header' : 'recruiting-header'}>
      <Link className={isJungle ? 'jungle-logo' : 'recruiting-brand'} to="/" aria-label="코알라 홈">
        <img className="public-header-symbol" src="/coala-logo.svg" alt="" />
        <img className={isJungle ? 'jungle-brand-image' : undefined} src="/coala-wordmark.svg" alt="Coala" />
      </Link>
      <nav aria-label={isJungle ? '동아리 소개 메뉴' : '주요 메뉴'}>
        {NAV_LINKS.map((link) => (
          <Link key={link.to} to={link.to} aria-current={pathname.startsWith(link.to) ? 'page' : undefined}>{link.label}</Link>
        ))}
      </nav>
    </header>
  )
}
