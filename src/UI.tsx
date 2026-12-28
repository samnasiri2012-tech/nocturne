import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { Check, Heart, X, ChevronLeft, type LucideIcon } from 'lucide-react'
import { asset } from './media'

export function IconButton({
  icon: Icon,
  label,
  action,
  active,
  children,
  size = 21,
  cls = '',
  fill = false,
}: {
  icon: LucideIcon
  label: string
  action: () => void
  active?: boolean
  children?: ReactNode
  size?: number
  cls?: string
  fill?: boolean
}) {
  return (
    <button
      type="button"
      className={'icon ' + cls}
      onClick={action}
      aria-label={label}
      title={label}
      aria-pressed={active}
    >
      <Icon size={size} strokeWidth={1.7} fill={fill ? 'currentColor' : 'none'} />
      {children}
    </button>
  )
}
export function Favorite({ name, on, action }: { name: string; on: boolean; action: () => void }) {
  return (
    <IconButton
      icon={Heart}
      label={on ? 'Remove ' + name + ' from favorites' : 'Favorite ' + name}
      cls="heart"
      fill={on}
      active={on}
      action={action}
    />
  )
}
export function Equalizer({ playing = true }: { playing?: boolean }) {
  return (
    <span className={'eq' + (playing ? ' pulse' : '')} aria-hidden>
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}
export function Logo({ home }: { home: () => void }) {
  return (
    <button className="logo" aria-label="Nocturne home" onClick={home}>
      <img alt="" src={asset('./moon.svg')} />
      NOCTURNE
    </button>
  )
}
export function Range({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (n: number) => void
}) {
  return (
    <input
      type="range"
      className="slider"
      aria-label={label}
      min="0"
      max="100"
      value={value}
      aria-valuetext={value + '%'}
      style={{ '--pct': value + '%' } as CSSProperties}
      onChange={(e) => onChange(+e.target.value)}
    />
  )
}
export function Switch({
  label,
  on,
  toggle,
  hint,
}: {
  label: string
  on: boolean
  toggle: () => void
  hint?: string
}) {
  return (
    <button className="toggleRow" role="switch" aria-label={label} aria-checked={on} onClick={toggle}>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <i />
    </button>
  )
}
export function Clock({ clock24 }: { clock24: boolean }) {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <time className="clock" title="Local time">
      {time.toLocaleTimeString('en-US', {
        hour: clock24 ? '2-digit' : 'numeric',
        minute: '2-digit',
        hour12: !clock24,
      })}
    </time>
  )
}

export type DialogInfo =
  | { title: string; body: string; action: () => void }
  | { title: string; value: string; action: (s: string) => void }
type OverlayProps = {
  title: string
  children: ReactNode
  close: () => void
  center?: boolean
  back?: () => void
  cls?: string
}
export function Overlay({ title, children, close, center, back, cls = '' }: OverlayProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const target = ref.current!
    const prev = document.activeElement
    target.showModal()
    const field = target.querySelector<HTMLInputElement>('input[type="text"][data-auto]')
    if (field) {
      field.focus()
      field.select()
    }
    return () => {
      target.close()
      if (prev instanceof HTMLElement) prev.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={(center ? 'modal' : 'drawer') + ' ' + cls}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet">
        <header>
          {back && <IconButton label="Back" icon={ChevronLeft} action={back} />}
          <h2>{title}</h2>
          <IconButton icon={X} label="Close" action={close} />
        </header>
        <div className="sheetBody">{children}</div>
      </div>
    </dialog>
  )
}
export function Prompt({ model, close }: { model: DialogInfo; close: () => void }) {
  const [value, setValue] = useState('value' in model ? model.value : '')
  const editing = 'value' in model
  const actionLabel = model.title.startsWith('Delete')
    ? 'Delete'
    : model.title.replace('?', '').replace('Switch timer mode', 'Switch mode')
  return (
    <Overlay title={model.title} close={close} center>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (editing && !value.trim()) return
          close()
          if (editing) model.action(value.trim())
          else model.action()
        }}
      >
        {editing ? (
          <label className="field">
            Name
            <input
              data-auto
              type="text"
              required
              maxLength={60}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
        ) : (
          <p>{model.body}</p>
        )}
        <div className="row end">
          <button type="button" className="soft" onClick={close}>
            Cancel
          </button>
          <button className={editing ? 'solid' : 'danger'} disabled={editing && !value.trim()}>
            {editing ? 'Save' : actionLabel}
          </button>
        </div>
      </form>
    </Overlay>
  )
}
export function Toast({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.showPopover?.()
  }, [])
  return (
    <div ref={ref} popover="manual" className="toast" role="status">
      <Check size={17} />
      {message}
    </div>
  )
}
