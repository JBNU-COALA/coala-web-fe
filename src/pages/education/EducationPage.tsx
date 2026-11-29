import { lazy, Suspense, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { CommunityBanner } from '../community/CommunityBanner'
import { educationApi, type EducationSubject } from '../../shared/api/education'
import { Icon } from '../../shared/ui/Icon'
import { RequireAuth } from '../../shared/auth/RequireAuth'
import { LoadingSkeleton } from '../../shared/ui/LoadingSkeleton'
import { routes } from '../../shared/routes'
import { subjectPath, subjectIcon } from './subjects'
import { CourseDetail, CourseList } from './CoursePages'
import { useCtfResource } from './hacking/useCtfResource'
import { CtfResourceState } from './hacking/CtfUi'
import { JupyterPage } from './JupyterPage'
import './education.css'

const HackingPage = lazy(() => import('./hacking/HackingPage').then((module) => ({ default: module.HackingPage })))
const AlgorithmsPage = lazy(() => import('./algorithms/OnlineJudge').then((module) => ({ default: module.AlgorithmsPage })))
const jupyter = { title: 'Jupyter 노트북', description: '파이썬을 실행하고 실습 노트를 저장하세요.' }
export function EducationPage() {
  const { pathname } = useLocation()
  const [revision, setRevision] = useState(0)
  const resource = useCtfResource(educationApi.subjects, revision)
  const subject = resource.data?.find((item) => pathname === subjectPath(item.id) || pathname.startsWith(`${subjectPath(item.id)}/`))
  const bannerFallback = pathname === routes.education.jupyter.root
    ? jupyter
    : pathname.startsWith(routes.education.hacking.root)
    ? { title: '해킹', description: 'CTF 문제와 실습으로 보안 지식을 배우고 실력을 키워요.' }
    : pathname.startsWith(routes.education.algorithms.root)
      ? { title: '알고리즘', description: '문제를 함께 풀며 알고리즘과 문제 해결 능력을 키워요.' }
      : { title: '교육', description: '함께 배우고 실습하며 개발 역량을 키워요.' }
  return <section className="coala-content page-frame education-page" aria-labelledby="education-heading">
    <CommunityBanner title={subject?.name?.trim() || bannerFallback.title} description={subject?.topics?.trim() || bannerFallback.description} headingLevel={1} titleId="education-heading" />
    <div className="page-container page-frame-body education-body">
      <Suspense fallback={<LoadingSkeleton variant="page" label="교육 과정을 불러오는 중..." />}><Routes>
        <Route index element={<><CtfResourceState {...resource} retry={() => setRevision((value) => value + 1)} />{resource.data && <EducationSubjects subjects={resource.data} />}</>} />
        <Route path="hacking/*" element={<HackingPage />} />
        <Route path="algorithms/*" element={<AlgorithmsPage />} />
        <Route path="jupyter" element={<RequireAuth><JupyterPage /></RequireAuth>} />
        <Route path="subjects/:subjectId" element={<CourseList />} />
        <Route path="courses/:courseId" element={<CourseDetail />} />
        <Route path="*" element={<Navigate to={routes.education.root} replace />} />
      </Routes></Suspense>
    </div>
  </section>
}
function EducationSubjects({ subjects }: { subjects: EducationSubject[] }) {
  return <>
    <div className="education-list-heading"><h2>교육 분야</h2></div>
    <div className="education-subject-list">{subjects.map((subject) => <Link className="education-subject" key={subject.id} to={subjectPath(subject.id)}>
      <div className="education-subject-head"><span className="education-subject-symbol"><Icon name={subjectIcon(subject.id)} size={22} /></span><h3>{subject.name}</h3></div>
      <p>{subject.topics}</p><div className="education-subject-footer"><span>{subject.courseCount}개 과정</span><Icon name="chevron-right" size={16} /></div>
    </Link>)}<Link className="education-subject" to={routes.education.jupyter.root}>
      <div className="education-subject-head"><span className="education-subject-symbol"><Icon name="file" size={22} /></span><h3>{jupyter.title}</h3></div>
      <p>{jupyter.description}</p><div className="education-subject-footer"><span>coala-jupyter</span><Icon name="chevron-right" size={16} /></div>
    </Link></div>
  </>
}
