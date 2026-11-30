import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import client from '../../shared/api/client'
import type { AttachmentUploadResponse } from '../../shared/api/attachments'
import { FeedbackAttachment } from './FeedbackAttachment'

vi.mock('../../shared/api/client', () => ({ default: { get: vi.fn() } }))
const image: AttachmentUploadResponse = { attachmentId: 123, originalName: 'shot.png', contentType: 'image/png', fileSize: 10, url: '/media/attachments/123/download', status: 'ACTIVE' }

beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:feedback-123'), revokeObjectURL: vi.fn() }))
})
afterEach(() => { cleanup(); vi.resetAllMocks() })

it('loads private files through the authenticated client instead of the raw URL and frees the blob on unmount', async () => {
  vi.mocked(client.get).mockResolvedValue({ data: new Blob(['x']) })
  const view = render(<FeedbackAttachment file={image} />)
  const img = await screen.findByRole('img', { name: 'shot.png' })
  expect(img.getAttribute('src')).toBe('blob:feedback-123')
  expect(client.get).toHaveBeenCalledWith('/api/attachments/123/download', expect.objectContaining({ responseType: 'blob' }))
  expect(document.querySelector('[src="/media/attachments/123/download"], [href="/media/attachments/123/download"]')).toBeNull()
  view.unmount()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:feedback-123')
})

it('shows an access message instead of a preview when the file is forbidden', async () => {
  vi.mocked(client.get).mockRejectedValue({ isAxiosError: true, response: { status: 403 } })
  render(<FeedbackAttachment file={image} />)
  await waitFor(() => expect(screen.getByText('볼 수 없는 파일')).toBeTruthy())
  expect(screen.queryByRole('img')).toBeNull()
})
