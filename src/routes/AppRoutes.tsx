import { lazy, Suspense } from 'react'
import { RouteFallback } from './RouteFallback'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { RequireAuth } from '@/auth/RequireAuth'
import { authDestination, authReturnTo } from '@/auth/returnTo'
import { routes } from '@/routes/paths'
import { LegacyAlumniRedirect } from './LegacyAlumniRedirect'
import {
  makePostRouteKey,
  parsePostRouteKey,
  parseRouteId,
} from '@/utils/communityBoards'
import { ManagementPage } from '@/pages/about/ManagementPage'

const ChatPage = lazy(() => import('@/pages/chat/ChatPage').then(m => ({ default: m.ChatPage })))
const HomePage = lazy(() => import('@/pages/home/HomePage').then((m) => ({ default: m.HomePage })))
const AllPostsPage = lazy(() => import('@/pages/posts/AllPostsPage').then((m) => ({ default: m.AllPostsPage })))
const QnaBoardPage = lazy(() => import('@/pages/community/QnaBoardPage').then((m) => ({ default: m.QnaBoardPage })))
const PostDetailPage = lazy(() => import('@/pages/posts/PostDetailPage').then((m) => ({ default: m.PostDetailPage })))
const PostWriterPage = lazy(() => import('@/pages/posts/PostWriterPage').then((m) => ({ default: m.PostWriterPage })))
const InfoSharePage = lazy(() => import('@/pages/info/InfoSharePage').then((m) => ({ default: m.InfoSharePage })))
const InfoDetailPage = lazy(() => import('@/pages/info/InfoDetailPage').then((m) => ({ default: m.InfoDetailPage })))
const AuthPage = lazy(() => import('@/pages/auth/AuthPage').then((m) => ({ default: m.AuthPage })))
const EmailVerificationPage = lazy(() => import('@/pages/auth/EmailVerificationPage').then((m) => ({ default: m.EmailVerificationPage })))
const PasswordResetPage = lazy(() => import('@/pages/auth/PasswordResetPage').then((m) => ({ default: m.PasswordResetPage })))
const RecruitPage = lazy(() => import('@/pages/recruit/RecruitPage').then((m) => ({ default: m.RecruitPage })))
const StudyActivityPage = lazy(() => import('@/pages/activity/StudyActivityPage').then((m) => ({ default: m.StudyActivityPage })))
const RecruitDetailPage = lazy(() => import('@/pages/recruit/RecruitDetailPage').then((m) => ({ default: m.RecruitDetailPage })))
const RecruitApplyPage = lazy(() => import('@/pages/recruit/RecruitApplyPage').then((m) => ({ default: m.RecruitApplyPage })))
const LeaderboardPage = lazy(() => import('@/pages/leaderboard/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })))
const FeedbackListPage = lazy(() => import('@/pages/feedback/FeedbackListPage').then((m) => ({ default: m.FeedbackListPage })))
const FeedbackWritePage = lazy(() => import('@/pages/feedback/FeedbackWritePage').then((m) => ({ default: m.FeedbackWritePage })))
const FeedbackDetailPage = lazy(() => import('@/pages/feedback/FeedbackDetailPage').then((m) => ({ default: m.FeedbackDetailPage })))
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const ServicesPage = lazy(() => import('@/pages/services/ServicesPage').then((m) => ({ default: m.ServicesPage })))
const ClubroomPage = lazy(() => import('@/pages/services/ClubroomPage').then((m) => ({ default: m.ClubroomPage })))
const ArchiveEditorPage = lazy(() => import('@/pages/archive/ArchiveEditorPage').then((m) => ({ default: m.ArchiveEditorPage })))
const ArchiveDetailPage = lazy(() => import('@/pages/archive/ArchiveDetailPage').then((m) => ({ default: m.ArchiveDetailPage })))
const ArchivePage = lazy(() => import('@/pages/archive/ArchivePage').then((m) => ({ default: m.ArchivePage })))
const AdminPage = lazy(() => import('@/pages/admin/AdminPage').then((m) => ({ default: m.AdminPage })))
const EducationPage = lazy(() => import('@/pages/education/EducationPage').then((m) => ({ default: m.EducationPage })))
const EmploymentPage = lazy(() => import('@/pages/employment/EmploymentPage').then((m) => ({ default: m.EmploymentPage })))

function PostDetailRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.board} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostDetailPage
      postId={postKey}
      onBack={() => navigate(routes.community.board)}
      onWrite={() => navigate(routes.community.boardPostNew)}
      onEdit={() => navigate(routes.community.boardPostEditor(parsedBoardId, parsedPostId))}
    />
  )
}

function LegacyCommunityPostRoute() {
  const { postId } = useParams<{ postId: string }>()
  if (!postId) return <Navigate to={routes.community.board} replace />
  const parsed = parsePostRouteKey(postId)
  return parsed ? (
    <Navigate to={routes.community.boardPost(parsed.boardId, parsed.postId)} replace />
  ) : (
    <Navigate to={routes.community.board} replace />
  )
}

function BoardPostEditorRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.board} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostWriterPage
      editPostId={postKey}
      onClose={(nextPost) => navigate(routes.community.boardPost(
        nextPost?.boardId ?? parsedBoardId,
        nextPost?.postId ?? parsedPostId,
      ))}
    />
  )
}

function LegacyBoardPostEditorRoute() {
  const { postId } = useParams<{ postId: string }>()
  if (!postId) return <Navigate to={routes.community.board} replace />
  const parsed = parsePostRouteKey(postId)
  return parsed ? (
    <Navigate to={routes.community.boardPostEditor(parsed.boardId, parsed.postId)} replace />
  ) : (
    <Navigate to={routes.community.board} replace />
  )
}

function QnaPostDetailRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.qna} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostDetailPage
      postId={postKey}
      onBack={() => navigate(routes.community.qna)}
      onWrite={() => navigate(routes.community.qnaPostNew)}
      onEdit={() => navigate(routes.community.qnaPostEditor(parsedBoardId, parsedPostId))}
    />
  )
}

function QnaPostEditorRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.qna} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostWriterPage
      writerType="qna"
      editPostId={postKey}
      onClose={(nextPost) => navigate(routes.community.qnaPost(
        nextPost?.boardId ?? parsedBoardId,
        nextPost?.postId ?? parsedPostId,
      ))}
    />
  )
}

function RecruitDetailRoute() {
  const { recruitId } = useParams<{ recruitId: string }>()
  const navigate = useNavigate()
  if (!recruitId) return <Navigate to={routes.community.recruit} replace />
  return (
    <RecruitDetailPage
      recruitId={recruitId}
      onBack={() => navigate(routes.community.recruit)}
      onApply={(id) => navigate(routes.community.recruitApplicationNew(id))}
    />
  )
}

function LegacyRecruitDetailRoute() {
  const { recruitId } = useParams<{ recruitId: string }>()
  if (!recruitId) return <Navigate to={routes.community.recruit} replace />
  return <Navigate to={routes.community.recruitNotice(recruitId)} replace />
}

function InfoDetailRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const navigate = useNavigate()
  const id = parseRouteId(infoId)
  if (!id) return <Navigate to={routes.community.info} replace />
  return <InfoDetailPage infoId={String(id)}
    onBack={() => navigate(routes.community.info)}
    onWrite={() => navigate(routes.community.infoPostNew)}
    onEdit={() => navigate(routes.community.infoPostEditor(id))} />
}

function LegacyInfoDetailRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const id = parseRouteId(infoId)
  return <Navigate to={id ? routes.community.infoPost(id) : routes.community.info} replace />
}

function InfoPostEditorRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const navigate = useNavigate()
  const id = parseRouteId(infoId)
  if (!id) return <Navigate to={routes.community.info} replace />
  return <PostWriterPage writerType="info" editPostId={String(id)}
    onClose={(nextPost) => navigate(routes.community.infoPost(nextPost?.postId ?? id))} />
}

function LegacyInfoPostEditorRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const id = parseRouteId(infoId)
  return <Navigate to={id ? routes.community.infoPostEditor(id) : routes.community.info} replace />
}

function UserProfileRoute() {
  const { userId } = useParams<{ userId: string }>()
  if (!userId) return <Navigate to="/users" replace />
  return <ProfilePage profileUserId={userId} />
}

function SettingsRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={routes.users.detail(user.id)} replace />
}

/** 앱 전체 라우트 표. 페이지는 필요할 때 불러온다(lazy). */
export function AppRoutes() {
  const { isLoggedIn, user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  return (
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route
            path="/portal"
            element={
              <RequireAuth>
              <HomePage
                onOpenAllPosts={() => navigate(routes.community.board)}
                onOpenInfo={() => navigate(routes.community.info)}
                onOpenPost={(boardId, postId) => navigate(routes.community.boardPost(boardId, postId))}
                onOpenInfoArticle={(infoId) => navigate(routes.community.infoPost(infoId))}
              />
              </RequireAuth>
            }
          />

          <Route path="/chat" element={<RequireAuth><ChatPage /></RequireAuth>} />
          <Route path="/about" element={<Navigate to="/" replace />} />
          <Route path="/education/*" element={<EducationPage />} />
          <Route path={routes.management} element={<ManagementPage />} />
          <Route path="/community/activity" element={<StudyActivityPage />} />
          <Route path={`${routes.community.alumni}/*`} element={<EmploymentPage />} />
          <Route path={`${routes.community.legacyEmployment}/*`} element={<LegacyAlumniRedirect />} />
          <Route path="/community/activity/records/new" element={<StudyActivityPage mode="new" />} />
          <Route path="/community/activity/records/:recordId" element={<StudyActivityPage mode="detail" />} />
          <Route path="/community/activity/records/:recordId/editor" element={<StudyActivityPage mode="edit" />} />
          <Route path="/community" element={<Navigate to="/portal" replace />} />
          <Route
            path="/community/board"
            element={
              <AllPostsPage
                onOpenPost={(boardId, postId) => navigate(routes.community.boardPost(boardId, postId))}
                onWritePost={() => navigate(routes.community.boardPostNew)}
                title="게시판"
              />
            }
          />
          <Route
            path="/community/info"
            element={
              <InfoSharePage
                onWriteInfo={() => navigate(routes.community.infoPostNew)}
                onOpenInfo={(infoId) => navigate(routes.community.infoPost(infoId))}
              />
            }
          />
          <Route
            path="/community/info/posts/new"
            element={
              <RequireAuth>
                <PostWriterPage
                  writerType="info"
                  onClose={(nextPost) => navigate(nextPost
                    ? routes.community.infoPost(nextPost.postId)
                    : routes.community.info)}
                />
              </RequireAuth>
            }
          />
          <Route
            path="/community/info/:boardId/posts/:infoId/editor"
            element={
              <RequireAuth>
                <LegacyInfoPostEditorRoute />
              </RequireAuth>
            }
          />
          <Route path="/community/info/:boardId/posts/:infoId" element={<LegacyInfoDetailRoute />} />
          <Route
            path="/community/info/posts/:infoId/editor"
            element={
              <RequireAuth>
                <InfoPostEditorRoute />
              </RequireAuth>
            }
          />
          <Route path="/community/info/posts/:infoId" element={<InfoDetailRoute />} />
          <Route
            path="/community/info/write"
            element={<Navigate to={routes.community.infoPostNew} replace />}
          />
          <Route path="/community/info/:infoId" element={<LegacyInfoDetailRoute />} />
          <Route
            path="/community/board/posts/new"
            element={
              <RequireAuth>
                <PostWriterPage onClose={() => navigate(routes.community.board)} />
              </RequireAuth>
            }
          />
          <Route
            path="/community/board/:boardId/posts/:postId/editor"
            element={
              <RequireAuth>
                <BoardPostEditorRoute />
              </RequireAuth>
            }
          />
          <Route path="/community/board/:boardId/posts/:postId" element={<PostDetailRoute />} />
          <Route
            path="/community/board/posts/:postId/editor"
            element={
              <RequireAuth>
                <LegacyBoardPostEditorRoute />
              </RequireAuth>
            }
          />
          <Route path="/community/board/posts/:postId" element={<LegacyCommunityPostRoute />} />
          <Route path="/community/board/write" element={<Navigate to={routes.community.boardPostNew} replace />} />
          <Route path="/community/write" element={<Navigate to={routes.community.boardPostNew} replace />} />
          <Route path="/community/posts/:postId" element={<LegacyCommunityPostRoute />} />

          <Route
            path="/community/qna"
            element={
              <QnaBoardPage
                onOpenPost={(boardId, postId) => navigate(routes.community.qnaPost(boardId, postId))}
                onWritePost={() => navigate(routes.community.qnaPostNew)}
              />
            }
          />
          <Route
            path="/community/qna/posts/new"
            element={
              <RequireAuth>
                <PostWriterPage writerType="qna" onClose={() => navigate(routes.community.qna)} />
              </RequireAuth>
            }
          />
          <Route
            path="/community/qna/:boardId/posts/:postId/editor"
            element={
              <RequireAuth>
                <QnaPostEditorRoute />
              </RequireAuth>
            }
          />
          <Route path="/community/qna/:boardId/posts/:postId" element={<QnaPostDetailRoute />} />

          <Route
            path="/community/recruit"
            element={<RecruitPage onSelectRecruit={(id) => navigate(routes.community.recruitNotice(id))} />}
          />
          <Route
            path="/community/recruit/notices/new"
            element={
              <RequireAuth>
                <RecruitPage
                  initialMode="write"
                  onSelectRecruit={(id) => navigate(routes.community.recruitNotice(id))}
                />
              </RequireAuth>
            }
          />
          <Route
            path="/community/recruit/applications/new"
            element={
              <RequireAuth>
                <RecruitApplyPage />
              </RequireAuth>
            }
          />
          <Route path="/community/recruit/notices/:recruitId" element={<RecruitDetailRoute />} />
          <Route path="/community/recruit/write" element={<Navigate to={routes.community.recruitNoticeNew} replace />} />
          <Route path="/community/recruit/apply" element={<Navigate to={`/community/recruit/applications/new${location.search}`} replace />} />
          <Route path="/community/recruit/:recruitId" element={<LegacyRecruitDetailRoute />} />
          <Route path="/recruit" element={<Navigate to={routes.community.recruit} replace />} />
          <Route path="/recruit/apply" element={<Navigate to={`/community/recruit/applications/new${location.search}`} replace />} />
          <Route
            path="/recruit/:recruitId"
            element={
              <Navigate
                to={routes.community.recruitNotice(location.pathname.split('/').filter(Boolean).at(-1) ?? '')}
                replace
              />
            }
          />

          <Route
            path="/users"
            element={<RequireAuth><LeaderboardPage /></RequireAuth>}
          />
          <Route path={routes.users.feedback} element={<RequireAuth><FeedbackListPage /></RequireAuth>} />
          <Route path={routes.users.feedbackNew} element={<RequireAuth><FeedbackWritePage /></RequireAuth>} />
          <Route path="/users/feedback/:feedbackId" element={<RequireAuth><FeedbackDetailPage /></RequireAuth>} />
          <Route
            path="/users/:userId"
            element={
              <RequireAuth>
                <UserProfileRoute />
              </RequireAuth>
            }
          />
          <Route path="/members" element={<Navigate to="/users" replace />} />
          <Route path="/activity" element={<Navigate to="/users" replace />} />
          <Route
            path="/settings"
            element={
              <RequireAuth>
                <SettingsRedirect />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <AdminPage />
              </RequireAuth>
            }
          />
          <Route path="/service/*" element={<Navigate to={{ pathname: routes.services.officialInstance, search: location.search, hash: location.hash }} replace />} />
          <Route path="/services/official" element={<Navigate to={{ pathname: routes.services.officialInstance, search: location.search, hash: location.hash }} replace />} />
          <Route path="/services/official/instance" element={<RequireAuth><ServicesPage /></RequireAuth>} />
          <Route path="/services/official/domain" element={<RequireAuth><ServicesPage /></RequireAuth>} />
          <Route path="/services/unofficial" element={<Navigate to={routes.services.user} replace />} />
          <Route path="/services/user/:serviceId" element={<ServicesPage />} />
          <Route path="/services/user" element={<ServicesPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/club-room" element={<Navigate to="/services/clubroom" replace />} />
          <Route path="/services/clubroom" element={<RequireAuth><ClubroomPage /></RequireAuth>} />
          <Route path="/archive/:category/new" element={<ArchiveEditorPage key={location.pathname} />} />
          <Route path="/archive/:category/:itemId/editor" element={<ArchiveEditorPage key={location.pathname} />} />
          <Route path="/archive/:category/:itemId" element={<ArchiveDetailPage key={location.pathname} />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/archive/labs" element={<ArchivePage />} />
          <Route path="/archive/agents" element={<ArchivePage />} />
          <Route path="/archive/skills" element={<ArchivePage />} />
          <Route
            path="/login"
            element={
              isLoggedIn ? (
                user?.verified === false ? (
                  <Navigate to={routes.auth.verifyEmail} replace state={{ email: user.email, from: authDestination(location.state) }} />
                ) : (
                  <Navigate to={authReturnTo(location.state, '/portal')} replace />
                )
              ) : (
                <AuthPage mode="login" onSwitchMode={() => navigate('/signup', { state: { from: authDestination(location.state) } })} />
              )
            }
          />
          <Route
            path="/signup"
            element={
              isLoggedIn ? (
                user?.verified === false ? (
                  <Navigate to={routes.auth.verifyEmail} replace state={{ email: user.email, from: authDestination(location.state) }} />
                ) : (
                  <Navigate to={authReturnTo(location.state, '/')} replace />
                )
              ) : (
                <AuthPage mode="signup" onSwitchMode={() => navigate('/login', { state: { from: authDestination(location.state) } })} />
              )
            }
          />
          <Route
            path="/email-verification"
            element={
              isLoggedIn && user?.verified !== false ? (
                <Navigate to={authReturnTo(location.state, '/')} replace />
              ) : (
                <EmailVerificationPage />
              )
            }
          />
          <Route path="/password-reset" element={<PasswordResetPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
  )
}
