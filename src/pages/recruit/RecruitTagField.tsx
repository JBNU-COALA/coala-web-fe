import { TagInput } from '@/components/editor/TagInput'

type RecruitTagFieldProps = {
  value: string
  onChange: (value: string) => void
}

/** 게시글 작성과 같은 태그 입력: 쉼표나 엔터로 #태그 배지를 만든다. */
export function RecruitTagField({ value, onChange }: RecruitTagFieldProps) {
  return (
    <div className="jcloud-field recruit-write-wide recruit-tag-field">
      <span className="jcloud-label">태그 (선택)</span>
      <TagInput value={value} onChange={onChange} />
    </div>
  )
}
