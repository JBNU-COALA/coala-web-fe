import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { Link } from 'react-router-dom'
import type { ComponentProps } from 'react'
import type { RecruitStatus } from '@/api/recruits'
import { routes } from '@/routes/paths'
import { Icon } from '@/components/ui/Icon'
import { SafeImage } from '@/components/ui/SafeImage'
import { CharacterAvatar } from '@/components/ui/CharacterAvatar'
import {
  formatHomeDate,
  getPostThumbnail,
  getServiceThumbnail,
  preview,
} from './homeEditorial'
import { infoCategoryLabel } from '@/utils/infoArticle'
import { useHomeFeed, type FeedSection } from './useHomeFeed'
import { HomeCarousel } from './HomeCarousel'
import './home-editorial.css'
import '@/styles/portal-badge-colors.css'

type HomePageProps = {
  onOpenAllPosts?: () => void
  onOpenInfo?: () => void
  onOpenPost?: (boardId: number, postId: number) => void
  onOpenInfoArticle?: (infoId: number) => void
}

const recruitStatusLabel: Record<RecruitStatus, string> = {
  open: '모집 중',
  'closing-soon': '마감 임박',
  closed: '마감',
}

export function HomePage({ onOpenAllPosts, onOpenInfo, onOpenPost, onOpenInfoArticle }: HomePageProps) {
  const { articles, posts, recruits, services, pending, errors, retry } = useHomeFeed()
  const errorNotice = (section: FeedSection, label: string, hasData: boolean) => errors[section] && (
    <div className="home-feed-error" role="status">
      <span>{hasData ? `${label} 일부를 불러오지 못했습니다. 표시된 내용을 확인하거나 다시 시도해주세요.` : `${label} 정보를 불러오지 못했습니다.`}</span>
      <button type="button" disabled={pending[section]} onClick={() => retry(section)} aria-label={`${label} 다시 시도`}>
        {pending[section] ? '불러오는 중…' : '다시 시도'}
      </button>
    </div>
  )

  return (
    <section className="coala-content coala-content--portal home-editorial">
      <HomeCarousel />

      <div className="home-feed-columns home-editorial-container">
        <section className="home-feed-column" aria-labelledby="home-posts-title" aria-busy={pending.posts}>
          <header className="home-editorial-section-head">
            <h2 id="home-posts-title"><span className="home-section-icon" aria-hidden="true">💬</span>게시판 <small className="home-sort-label">최신순</small></h2>
            <HomeLink to={routes.community.board} onNavigate={onOpenAllPosts} aria-label="게시판 더보기">더보기 <Icon name="chevron-right" size={18} /></HomeLink>
          </header>
          {pending.posts && posts.length === 0 ? <LoadingSkeleton variant="list" count={3} label="게시글 불러오는 중" /> : <ul className="home-feed-list">
            {posts.slice(0, 4).map((post) => (
              <li key={`${post.boardId}-${post.postId}`}>
                <HomeLink className="home-feed-row" to={routes.community.boardPost(post.boardId, post.postId)} onNavigate={onOpenPost ? () => onOpenPost(post.boardId, post.postId) : undefined}>
                  <span className="home-feed-body">
                    <span className="home-feed-copy"><strong>{post.title}</strong><span>{preview(post.content)}</span></span>
                    {getPostThumbnail(post) !== '/coala-card-placeholder.png' && <SafeImage className="home-feed-thumb" src={getPostThumbnail(post)} alt="" loading="lazy" />}
                  </span>
                  <span className="home-feed-meta">
                    <span className="home-feed-tag">{post.boardName || '게시판'}</span>
                    <span aria-label={`조회 ${post.viewCount}`}><Icon name="eye" size={16} />{post.viewCount}</span>
                    <span aria-label={`댓글 ${post.commentCount ?? 0}`}><Icon name="message" size={16} />{post.commentCount ?? 0}</span>
                    <time dateTime={post.createdAt}>{formatHomeDate(post.createdAt)}</time>
                  </span>
                </HomeLink>
              </li>
            ))}
            {posts.length === 0 && !errors.posts && <li className="home-editorial-empty">게시글이 없습니다.</li>}
          </ul>}
          {errorNotice('posts', '게시글', posts.length > 0)}
        </section>

        <section className="home-feed-column" aria-labelledby="home-info-title" aria-busy={pending.articles}>
          <header className="home-editorial-section-head">
            <h2 id="home-info-title"><span className="home-section-icon" aria-hidden="true">📚</span>정보공유 <small className="home-sort-label">최신순</small></h2>
            <HomeLink to={routes.community.info} onNavigate={onOpenInfo} aria-label="정보공유 더보기">더보기 <Icon name="chevron-right" size={18} /></HomeLink>
          </header>
          {pending.articles && articles.length === 0 ? <LoadingSkeleton variant="list" count={3} label="정보공유 불러오는 중" /> : <ul className="home-feed-list">
            {articles.slice(0, 4).map((article) => (
              <li key={article.id}>
                <HomeLink className="home-feed-row" to={routes.community.infoPost(article.id)} onNavigate={onOpenInfoArticle ? () => onOpenInfoArticle(article.id) : undefined}>
                  <span className="home-feed-body"><span className="home-feed-copy"><strong>{article.title}</strong><span>{preview(article.content)}</span></span></span>
                  <span className="home-feed-meta">
                    <span className="home-feed-tag">{infoCategoryLabel[article.filter]}</span>
                    <span aria-label={`조회 ${article.viewCount}`}><Icon name="eye" size={16} />{article.viewCount}</span>
                    <time dateTime={article.createdAt ?? undefined}>{formatHomeDate(article.createdAt)}</time>
                  </span>
                </HomeLink>
              </li>
            ))}
            {articles.length === 0 && !errors.articles && <li className="home-editorial-empty">새로운 이야기를 준비하고 있습니다.</li>}
          </ul>}
          {errorNotice('articles', '정보공유', articles.length > 0)}
        </section>

        <section className="home-feed-column home-feed-column--recruit" aria-labelledby="home-recruit-title" aria-busy={pending.recruits}>
          <header className="home-editorial-section-head">
            <h2 id="home-recruit-title"><span className="home-section-icon" aria-hidden="true">🤝</span>멤버 모집 <small className="home-sort-label">최신순</small></h2>
            <HomeLink to={routes.community.recruit} aria-label="멤버 모집 더보기">더보기 <Icon name="chevron-right" size={18} /></HomeLink>
          </header>
          {pending.recruits && recruits.length === 0 ? <LoadingSkeleton variant="list" count={3} label="모집 불러오는 중" /> : <ul className="home-feed-list">
            {recruits.slice(0, 4).map((recruit) => (
              <li key={recruit.id}>
                <HomeLink className="home-feed-row" to={routes.community.recruitNotice(recruit.id)}>
                  <span className="home-feed-body"><span className="home-feed-copy"><strong>{recruit.title}</strong><span>{recruit.shortDesc}</span></span></span>
                  <span className="home-feed-meta">
                    <span className={`home-feed-tag home-recruit-status--${recruit.status}`}>{recruitStatusLabel[recruit.status]}</span>
                    <span aria-label={`모집 인원 ${recruit.currentMembers}/${recruit.maxMembers}명`}>{recruit.currentMembers}/{recruit.maxMembers}명</span>
                    {recruit.meetingType && <span>{recruit.meetingType}</span>}
                    <time dateTime={recruit.createdAt}>{formatHomeDate(recruit.createdAt)}</time>
                  </span>
                </HomeLink>
              </li>
            ))}
            {recruits.length === 0 && !errors.recruits && <li className="home-editorial-empty">등록된 모집 글이 없습니다.</li>}
          </ul>}
          {errorNotice('recruits', '모집', recruits.length > 0)}
        </section>
      </div>

      <section className="home-services home-editorial-container" aria-labelledby="home-services-title" aria-busy={pending.services}>
        <header className="home-editorial-section-head">
          <div>
            <h2 id="home-services-title"><span className="home-section-icon" aria-hidden="true">🐨</span>코알라가 만든 서비스</h2>
          </div>
          <HomeLink to={routes.services.user}>
            서비스 전체 보기
            <Icon name="chevron-right" size={16} />
          </HomeLink>
        </header>
        <div className="home-service-grid">
          {pending.services && services.length === 0 && <LoadingSkeleton variant="cards" count={3} className="skeleton-list-slot" label="서비스를 불러오는 중입니다." />}
          {services.map((service) => (
            <HomeLink key={service.id} className="home-service-item" to={routes.services.userDetail(service.id)}>
              <span className="home-service-image">
                <SafeImage
                  src={service.imageUrl ? getServiceThumbnail(service.imageUrl) : '/portal-koala-team.png'}
                  alt=""
                  loading="lazy"
                  fallback={<img src="/portal-koala-team.png" alt="" loading="lazy" />}
                />
              </span>
              <span className="home-service-copy">
                <span className="home-service-title-row"><strong>{service.title}</strong><small className="home-service-status">{service.status}</small></span>
                <span>{service.summary}</span>
                {service.tags.length > 0 && <span className="home-service-tags">{service.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</span>}
                <span className="home-service-owner"><CharacterAvatar name={service.owner} size="xs" /><span>{service.owner}</span></span>
              </span>
            </HomeLink>
          ))}
          {!pending.services && !errors.services && services.length === 0 && <p className="home-editorial-empty">공개된 유저 서비스가 없습니다.</p>}
        </div>
        {errorNotice('services', '서비스', services.length > 0)}
      </section>
    </section>
  )
}

function HomeLink({ onNavigate, ...props }: ComponentProps<typeof Link> & { onNavigate?: () => void }) {
  return <Link {...props} onClick={event => {
    if (onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault()
      onNavigate()
    }
  }} />
}
