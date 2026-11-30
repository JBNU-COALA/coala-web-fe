import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { siteApi, type SiteBanner } from '@/api/site'
import { routes } from '@/routes/paths'
import { Icon } from '@/components/ui/Icon'
import { SafeImage } from '@/components/ui/SafeImage'
import { resolveApiAssetUrl } from '@/api/client'
import './HomeCarousel.css'

export function HomeCarousel() {
  const [banners, setBanners] = useState<SiteBanner[]>([])
  const [loaded, setLoaded] = useState(false)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const activeIndex = banners.length ? index % banners.length : 0

  useEffect(() => {
    let active = true
    async function loadBanners() {
      try {
        const items = await siteApi.getBanners()
        if (active) setBanners(items.filter((item) => item.enabled).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id))
      } catch {
        // 배너는 선택 콘텐츠라 불러오지 못하면 영역을 숨긴다.
      } finally {
        if (active) setLoaded(true)
      }
    }
    void loadBanners()
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', onChange)
    return () => { active = false; preference.removeEventListener('change', onChange) }
  }, [])

  useEffect(() => {
    if (!playing || hovered || focused || reducedMotion || banners.length < 2) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((current) => (current + 1) % banners.length)
    }, 6500)
    return () => window.clearInterval(timer)
  }, [playing, hovered, focused, reducedMotion, banners.length])

  function move(direction: number) {
    setIndex((current) => (current + direction + banners.length) % banners.length)
  }

  // 불러오는 동안에는 같은 크기의 빈 자리만 잡아 레이아웃이 밀리지 않게 한다.
  if (!loaded) return <div className="home-carousel home-carousel--loading" aria-hidden="true" />
  if (banners.length === 0) return null

  return (
    <section className={`home-carousel${!playing || hovered || focused ? ' is-paused' : ''}`} aria-label="코알라 주요 소식" aria-roledescription="캐러셀" tabIndex={0}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
      onKeyDown={(event) => {
        if (event.key === ' ' && event.target === event.currentTarget) {
          event.preventDefault()
          setPlaying((current) => !current)
        }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
      onTouchStart={(event) => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY } }}
      onTouchEnd={(event) => {
        if (!touchStart.current) return
        const dx = event.changedTouches[0].clientX - touchStart.current.x
        const dy = event.changedTouches[0].clientY - touchStart.current.y
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1)
        touchStart.current = null
      }}>
      <div className="home-carousel-track">
        {banners.map((banner, slideIndex) => {
          const Heading = slideIndex === 0 ? 'h1' : 'h2'
          const target = /^\/(?!\/)/.test(banner.targetPath) && !/[\\\s]/.test(banner.targetPath) ? banner.targetPath : routes.home
          const loading = slideIndex === 0 ? 'eager' : 'lazy'
          return (
            <div key={banner.id} className={`home-carousel-slide home-carousel-slide--${banner.tone}${slideIndex === activeIndex ? ' is-active' : ''}${banner.imageUrl ? ' home-carousel-slide--media' : ''}`}
              role="group" aria-roledescription="슬라이드" aria-label={`${slideIndex + 1} / ${banners.length}`}
              aria-hidden={slideIndex !== activeIndex} inert={slideIndex !== activeIndex}>
              {banner.imageUrl ? (
                /* 원본 구도를 보존하고 남는 영역은 장식용 배경으로 채운다. */
                <Link to={target} className="home-carousel-media">
                  <SafeImage className="home-carousel-media-backdrop" src={resolveApiAssetUrl(banner.imageUrl)} alt="" aria-hidden="true" loading={loading}
                    fallback={<span aria-hidden="true" />} />
                  <SafeImage src={resolveApiAssetUrl(banner.imageUrl)} alt="" loading={loading}
                    fetchPriority={slideIndex === 0 ? 'high' : undefined}
                    fallback={<span className="home-carousel-media-fallback" aria-hidden="true" />} />
                  <Heading className="home-carousel-media-label">{banner.title}</Heading>
                </Link>
              ) : (
                <div className="page-container home-carousel-inner">
                  <div className="home-carousel-copy">
                    {banner.eyebrow && <p className="home-carousel-eyebrow">{banner.eyebrow}</p>}
                    <Heading>{banner.title}</Heading>
                    <p className="home-carousel-description">
                      {banner.description.split(/(?<=[.!?])\s+|\n+/).filter(Boolean).map((sentence, index) => (
                        <span className="home-carousel-description-line" key={index}>{sentence}</span>
                      ))}
                    </p>
                    <Link to={target} className="home-carousel-link">{banner.actionLabel || '자세히 보기'}<Icon name="chevron-right" size={16} /></Link>
                  </div>
                  <div className="home-carousel-art" aria-hidden="true">
                    <SafeImage src={['/portal-koala-welcome.png', '/portal-koala-community.png', '/portal-koala-team.png'][slideIndex % 3]} alt="" loading={loading}
                      fallback={<span className="home-carousel-art-fallback" />} />
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {banners.length > 1 && <div className="home-carousel-controls page-container">
        <button className="home-carousel-control" type="button" aria-label="이전 배너" onClick={() => move(-1)}><Icon name="chevron-left" size={16} /></button>
        <div className="home-carousel-dots" aria-label="배너 선택">
          {banners.map((banner, i) => <button key={banner.id} type="button" aria-label={`${i + 1}. ${banner.title}`}
            aria-current={i === activeIndex ? 'true' : undefined} onClick={() => setIndex(i)}><span /><small className="home-carousel-tooltip" aria-hidden="true">{banner.title}</small></button>)}
        </div>
        <button className="home-carousel-control" type="button" aria-label="다음 배너" onClick={() => move(1)}><Icon name="chevron-right" size={16} /></button>
        {!reducedMotion && <button className="home-carousel-control home-carousel-playback" type="button" aria-label={playing ? '배너 자동 재생 정지' : '배너 자동 재생 시작'} onClick={() => setPlaying(current => !current)}>{playing ? '정지' : '재생'}</button>}
      </div>}
    </section>
  )
}
