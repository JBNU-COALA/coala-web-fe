import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from '@/components/ui/Icon'
import './button.css'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  /** 글자 앞에 붙일 아이콘 */
  icon?: IconName
  /** 처리 중이면 누를 수 없고 loadingLabel을 보여준다. */
  loading?: boolean
  loadingLabel?: string
  children: ReactNode
}

const ICON_SIZE: Record<ButtonSize, number> = { sm: 13, md: 14, lg: 16 }

/**
 * 사이트 공용 버튼. 페이지마다 따로 만들던 검정(primary)·테두리(secondary)·텍스트(ghost)·위험(danger) 버튼을 하나로 쓴다.
 * 기본 type은 "button"이라 폼 안에서 실수로 제출되지 않는다.
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  loading = false,
  loadingLabel,
  type = 'button',
  className = '',
  disabled,
  children,
  ...rest
}: ButtonProps) {
  const classes = ['coala-button', `coala-button--${variant}`, `coala-button--${size}`, className].filter(Boolean).join(' ')
  return (
    <button {...rest} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined}>
      {loading ? <span className="coala-button-spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={ICON_SIZE[size]} />}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
    </button>
  )
}
