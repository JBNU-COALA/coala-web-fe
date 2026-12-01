import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { RecruitItem } from '@/api/recruits'
import { RecruitCard } from './RecruitCard'

it('displays precise UTC uploads in Korea and still accepts legacy date-only responses', () => {
  const item: RecruitItem = { id: '1', title: '모집', status: 'open', currentMembers: 1, maxMembers: 3,
    shortDesc: '함께 개발해요', detailContent: [], host: '코알라', views: 0,
    createdAt: '2026-11-30T15:30:00.123456', category: 'project', hostInitials: '코', hostTone: 'mint',
    hostRole: '팀장', trustScore: 0, tags: [], techStack: [], roles: [], meetingType: '온라인',
    expectedDuration: '', processList: [], comments: [], bookmarks: 0 }
  const props = { item, variant: 'public' as const, categoryLabel: '프로젝트', onSelect: vi.fn(), onOpenApplication: vi.fn() }
  const { rerender } = render(<ul><RecruitCard {...props} /></ul>)
  expect(screen.getByText('2026. 12. 01.')).toBeTruthy()
  rerender(<ul><RecruitCard {...props} item={{ ...item, createdAt: '2026.11.30' }} /></ul>)
  expect(screen.getByText('2026. 11. 30.')).toBeTruthy()
})
