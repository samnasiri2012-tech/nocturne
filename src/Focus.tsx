import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Ellipsis,
  ListChecks,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import './focus.css'

const KEY = 'nocturne.focus'
const MINUTE = 60_000
const modes = {
  pomodoro: 'Pomodoro',
  deep: 'Deep Focus',
  break: 'Short Break',
  custom: 'Custom',
} as const
type Mode = keyof typeof modes
type WorkMode = Exclude<Mode, 'break'>
type Task = { id: string; text: string; done: boolean }
type Session = { mode: WorkMode; minutes: number; at: number; task?: string }
type State = {
  mode: Mode
  workMode: WorkMode
  custom: number
  remaining: number
  endsAt: number | null
  autoBreak: boolean
  sound: boolean
  tasks: Task[]
  selected: string | null
  history: Session[]
}
type Options = {
  notify: (message: string) => void
  chime: () => void
  unlock: () => void
  confirm: (title: string, body: string, action: () => void) => void
}

function minutesFor(mode: Mode, custom: number) {
  return { pomodoro: 25, deep: 50, break: 5, custom }[mode]
}

function initial(): State {
  return {
    mode: 'pomodoro',
    workMode: 'pomodoro',
    custom: 30,
    remaining: 25 * MINUTE,
    endsAt: null,
    autoBreak: false,
    sound: true,
    tasks: [],
    selected: null,
    history: [],
  }
}

function validMinutes(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 720
}

function restore(raw: string | null): State {
  if (!raw) return initial()
  const s: State = JSON.parse(raw)
  const isWork = (m: Mode) => m === 'pomodoro' || m === 'deep' || m === 'custom'
  if (
    !s ||
    !(isWork(s.mode) || s.mode === 'break') ||
    !isWork(s.workMode) ||
    !validMinutes(s.custom) ||
    !Number.isInteger(s.remaining) ||
    s.remaining < 1 ||
    s.remaining > minutesFor(s.mode, s.custom) * MINUTE ||
    (s.endsAt !== null && (!Number.isSafeInteger(s.endsAt) || s.endsAt <= 0)) ||
    typeof s.autoBreak !== 'boolean' ||
    typeof s.sound !== 'boolean' ||
    !Array.isArray(s.tasks) ||
    !s.tasks.every(
      (t) => t && typeof t.id === 'string' && typeof t.text === 'string' && typeof t.done === 'boolean',
    ) ||
    !Array.isArray(s.history) ||
    !s.history.every(
      (h) =>
        h &&
        isWork(h.mode) &&
        validMinutes(h.minutes) &&
        Number.isSafeInteger(h.at) &&
        Number.isFinite(new Date(h.at).getTime()) &&
        (h.task === undefined || typeof h.task === 'string'),
    )
  )
    throw new Error('Invalid focus data')
  return { ...s, selected: s.tasks.some((t) => t.id === s.selected) ? s.selected : null }
}

function ready(s: State, mode: Mode, custom = s.custom): State {
  return {
    ...s,
    mode,
    custom,
    workMode: mode === 'break' ? s.workMode : mode,
    remaining: minutesFor(mode, custom) * MINUTE,
    endsAt: null,
  }
}

function timeLeft(s: State, now: number) {
  return s.endsAt === null ? s.remaining : Math.max(0, Math.min(s.remaining, s.endsAt - now))
}

// Count completed work once, even after a reload. A break starts at the original
// deadline so a suspended tab cannot turn an elapsed break into another five minutes.
function advance(s: State, now: number): State {
  if (!s.endsAt || now < s.endsAt) return s
  if (s.mode === 'break') return ready(s, s.workMode)
  const session: Session = {
    at: s.endsAt,
    minutes: minutesFor(s.mode, s.custom),
    mode: s.mode,
    task: s.tasks.find((t) => t.id === s.selected)?.text,
  }
  const next = ready({ ...s, history: [session, ...s.history] }, 'break')
  if (!s.autoBreak) return next
  const endOfBreak = s.endsAt + next.remaining
  return endOfBreak > now ? { ...next, endsAt: endOfBreak } : ready(next, s.workMode)
}

function displayTime(ms: number) {
  const seconds = Math.ceil(ms / 1_000)
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

function duration(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const rest = minutes % 60
  return `${Math.floor(minutes / 60)}h${rest ? ' ' + rest + 'm' : ''}`
}

function totals(history: Session[], midnight: number) {
  const tomorrow = new Date(midnight).setHours(24, 0, 0, 0)
  const today = history.filter((h) => h.at >= midnight && h.at < tomorrow)
  const sum = (items: Session[]) => items.reduce((n, h) => n + h.minutes, 0)
  return { todayCount: today.length, todayMinutes: sum(today), totalMinutes: sum(history) }
}

export function useFocus(options: Options) {
  const error = useRef(false)
  const [data, setData] = useState<State>(() => {
    try {
      return restore(localStorage.getItem(KEY))
    } catch {
      error.current = true
      return initial()
    }
  })
  const latest = useRef(data)
  const callbacks = useRef(options)
  const [now, setNow] = useState(Date.now)
  const originalTitle = useRef(document.title)

  useEffect(() => {
    callbacks.current = options
  })

  function update(change: (s: State) => State) {
    const next = change(latest.current)
    if (latest.current === next) return
    latest.current = next
    setData(next)
    setNow(Date.now())
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      if (!error.current)
        callbacks.current.notify('Storage is full or unavailable. Focus changes may be lost on reload.')
      error.current = true
    }
  }

  useEffect(() => {
    if (error.current) callbacks.current.notify('Could not restore focus data on this device.')
    function sync(event: StorageEvent) {
      if (event.key !== KEY && event.key !== null) return
      try {
        latest.current = restore(localStorage.getItem(KEY))
        setData(latest.current)
        setNow(Date.now())
      } catch {
        callbacks.current.notify('Could not sync focus data across tabs.')
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  // Only redraw on second boundaries. An idle timer wakes at local midnight
  // to roll over the daily totals. Resume events also correct clock changes.
  useEffect(() => {
    let timer: number
    function tick() {
      window.clearTimeout(timer)
      const at = Date.now()
      setNow(at)
      const current = latest.current
      const next = advance(current, at)
      if (next !== current) {
        update(() => next)
        if (current.sound && current.endsAt && at - current.endsAt < MINUTE) callbacks.current.chime()
        callbacks.current.notify(
          current.mode === 'break'
            ? 'Break complete. Ready for another session?'
            : next.endsAt
              ? 'Focus complete. Your five-minute break has started.'
              : next.mode === 'break'
                ? 'Focus complete. Take a short break.'
                : 'Your focus session and break are complete.',
        )
      }
      const delay = next.endsAt ? (next.endsAt - at) % 1000 || 1000 : new Date(at).setHours(24, 0, 0, 0) - at
      timer = window.setTimeout(tick, delay + 5)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('pageshow', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [data.endsAt])

  const total = minutesFor(data.mode, data.custom) * MINUTE
  const left = timeLeft(data, now)
  const label = displayTime(left)
  const running = data.endsAt !== null
  const started = running || left < total
  const midnight = new Date(now).setHours(0, 0, 0, 0)
  const stats = useMemo(() => totals(data.history, midnight), [data.history, midnight])
  useEffect(() => {
    document.title = started
      ? `${label} · ${running ? modes[data.mode] : 'Paused'} · NOCTURNE`
      : originalTitle.current
    return () => {
      document.title = originalTitle.current
    }
  }, [label, running, started, data.mode])

  function changeMode(mode: Mode, title: string) {
    const apply = () => update((s) => (s.mode === data.mode ? ready(s, mode) : s))
    if (started) options.confirm(title, 'The current session will end without being counted.', apply)
    else apply()
  }

  function toggle() {
    if (!running && data.sound) options.unlock()
    update((s) => {
      const at = Date.now()
      if (!s.endsAt) return { ...s, endsAt: at + s.remaining }
      if (s.endsAt <= at) return advance(s, at)
      return { ...s, remaining: timeLeft(s, at), endsAt: null }
    })
  }

  function removeTask(task: Task) {
    options.confirm(
      'Delete task?',
      `“${task.text}” will be removed from your list. Completed sessions will stay in your history.`,
      () =>
        update((s) => ({
          ...s,
          tasks: s.tasks.filter((t) => t.id !== task.id),
          selected: s.selected === task.id ? null : s.selected,
        })),
    )
  }

  return {
    data,
    update,
    running,
    started,
    label,
    progress: left / total,
    toggle,
    changeMode,
    removeTask,
    unlock: options.unlock,
    ...stats,
  }
}

type FocusProps = { focus: ReturnType<typeof useFocus> }

function CustomMinutes({ focus }: FocusProps) {
  const { data, update, started } = focus
  const [draft, setDraft] = useState(String(data.custom))
  useEffect(() => {
    setDraft(String(data.custom))
  }, [data.custom, started])
  const invalid = !validMinutes(Number(draft))
  return (
    <form
      className="ft-custom"
      id="ft-duration"
      onSubmit={(e) => {
        e.preventDefault()
        if (!started && !invalid) focus.toggle()
      }}
    >
      <label>
        Duration
        <input
          type="number"
          inputMode="numeric"
          aria-label="Custom duration in minutes"
          value={draft}
          required
          min={1}
          max={720}
          disabled={started}
          aria-invalid={invalid}
          onChange={(e) => {
            setDraft(e.target.value)
            const n = e.target.valueAsNumber
            if (validMinutes(n)) update((s) => ready(s, 'custom', n))
          }}
        />
        min
      </label>
      {invalid && <span role="alert">Choose 1 to 720 whole minutes.</span>}
    </form>
  )
}

function SessionTasks({ focus }: FocusProps) {
  const {
    data: { tasks, selected },
    update,
    removeTask,
  } = focus
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState('')
  const [editText, setEditText] = useState('')
  const [expanded, setExpanded] = useState('')

  function changeTask(id: string, patch: Partial<Task>) {
    update((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
  }

  function move(id: string, by: number) {
    update((s) => {
      const next = [...s.tasks]
      const i = next.findIndex((t) => t.id === id)
      if (i < 0 || i + by < 0 || i + by >= next.length) return s
      const [item] = next.splice(i, 1)
      next.splice(i + by, 0, item)
      return { ...s, tasks: next }
    })
  }

  return (
    <section className="ft-tasks" aria-label="Session tasks">
      <div className="ft-heading">
        <h3>Tasks</h3>
        {tasks.length > 0 && (
          <span>
            {tasks.filter((t) => t.done).length} of {tasks.length} complete
          </span>
        )}
      </div>
      <form
        className="ft-input"
        onSubmit={(e) => {
          e.preventDefault()
          const text = draft.trim()
          if (!text) return
          const task = { id: crypto.randomUUID?.() ?? String(Date.now()), text, done: false }
          update((s) => ({
            ...s,
            tasks: [...s.tasks, task],
            selected: s.tasks.length === 0 ? task.id : s.selected,
          }))
          setDraft('')
          setExpanded('')
        }}
      >
        <input
          type="text"
          aria-label="New task"
          maxLength={120}
          value={draft}
          placeholder="What are you working on?"
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" aria-label="Add task" title="Add task" disabled={!draft.trim()}>
          <Plus size={18} />
        </button>
      </form>
      {!tasks.length ? (
        <div className="ft-empty">
          <ListChecks size={16} /> Add a task to link it to your session.
        </div>
      ) : (
        <>
          <p className="ft-hint">Select a task to link or unlink it from this session.</p>
          <ul>
            {tasks.map((task, index) => {
              const active = selected === task.id
              const open = expanded === task.id
              return (
                <li key={task.id} className={active ? 'ft-linked' : ''}>
                  {editing === task.id ? (
                    <form
                      className="ft-input"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (!editText.trim()) return
                        changeTask(task.id, { text: editText.trim() })
                        setEditing('')
                      }}
                    >
                      <input
                        autoFocus
                        aria-label="Task name"
                        maxLength={120}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation()
                            e.preventDefault()
                            setEditing('')
                          }
                        }}
                      />
                      <button
                        type="submit"
                        disabled={!editText.trim()}
                        aria-label="Save task"
                        title="Save task"
                      >
                        <Check size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing('')}
                        aria-label="Cancel edit"
                        title="Cancel edit"
                      >
                        <X size={17} />
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="ft-task">
                        <button
                          role="checkbox"
                          aria-checked={task.done}
                          aria-label={`Complete ${task.text}`}
                          title={task.done ? 'Mark incomplete' : 'Mark complete'}
                          onClick={() => changeTask(task.id, { done: !task.done })}
                        >
                          <span>{task.done && <Check size={13} strokeWidth={2.5} />}</span>
                        </button>
                        <button
                          className="ft-task-name"
                          aria-pressed={active}
                          title={active ? 'Unlink from session' : 'Link to session'}
                          onClick={() => update((s) => ({ ...s, selected: active ? null : task.id }))}
                        >
                          <span className={task.done ? 'ft-done' : ''}>{task.text}</span>
                          {active && (
                            <small>
                              <Target size={12} /> Linked to session
                            </small>
                          )}
                        </button>
                        <button
                          aria-label={`Options for ${task.text}`}
                          title="Task options"
                          aria-expanded={open}
                          onClick={() => setExpanded(open ? '' : task.id)}
                        >
                          <Ellipsis size={18} />
                        </button>
                      </div>
                      {open && (
                        <div className="ft-task-actions">
                          <button
                            title="Edit task"
                            aria-label="Edit task"
                            onClick={() => {
                              setEditText(task.text)
                              setEditing(task.id)
                              setExpanded('')
                            }}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            title="Move up"
                            aria-label="Move up"
                            disabled={index === 0}
                            onClick={() => move(task.id, -1)}
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            title="Move down"
                            aria-label="Move down"
                            disabled={index === tasks.length - 1}
                            onClick={() => move(task.id, 1)}
                          >
                            <ArrowDown size={16} />
                          </button>
                          <button
                            title="Delete task"
                            aria-label="Delete task"
                            onClick={() => removeTask(task)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}

export function FocusPanel({ focus }: FocusProps) {
  const { data, running, started, label, progress, changeMode, update, toggle, todayCount, todayMinutes } =
    focus
  const customStart = data.mode === 'custom' && !started
  return (
    <div className="ft-panel">
      <div className="ft-modes" role="group" aria-label="Timer mode">
        {(Object.keys(modes) as Mode[]).map((mode) => (
          <button
            key={mode}
            aria-pressed={data.mode === mode}
            title={`${modes[mode]} · ${minutesFor(mode, data.custom)} minutes`}
            onClick={() => {
              if (mode !== data.mode) changeMode(mode, 'Switch timer mode?')
            }}
          >
            {modes[mode]}
          </button>
        ))}
      </div>
      {data.mode === 'custom' && <CustomMinutes focus={focus} />}
      <div className="ft-dial" role="timer" aria-label={`${modes[data.mode]} time remaining`}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient id="nocturne-progress" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop stopColor="var(--accent)" />
              <stop offset="1" stopColor="#88d6ff" />
            </linearGradient>
          </defs>
          <circle cx="100" cy="100" r="92" stroke="var(--line)" />
          <circle
            cx="100"
            cy="100"
            r="92"
            pathLength="100"
            stroke="url(#nocturne-progress)"
            strokeDasharray="100"
            strokeDashoffset={(1 - progress) * 100}
            strokeLinecap="round"
            className={running ? 'ft-running' : ''}
          />
        </svg>
        <strong className={label.length > 5 ? 'ft-long' : ''}>{label}</strong>
        <span>
          {running ? (data.mode === 'break' ? 'On a break' : 'Focusing') : started ? 'Paused' : 'Ready'}
        </span>
      </div>
      <div className="ft-controls">
        <button
          title="Reset timer"
          aria-label="Reset timer"
          disabled={!started}
          onClick={() => changeMode(data.mode, 'Reset timer?')}
        >
          <RotateCcw size={17} />
        </button>
        <button
          className="ft-play"
          form={customStart ? 'ft-duration' : undefined}
          type={customStart ? 'submit' : 'button'}
          onClick={customStart ? undefined : toggle}
        >
          {running ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          {running ? 'Pause' : started ? 'Resume' : data.mode === 'break' ? 'Start break' : 'Start session'}
        </button>
        <button
          title="Skip session"
          aria-label="Skip session"
          onClick={() => changeMode(data.mode === 'break' ? data.workMode : 'break', 'Skip session?')}
        >
          <SkipForward size={17} />
        </button>
      </div>
      <p className="ft-today">
        Today <i /> {todayCount} {todayCount === 1 ? 'session' : 'sessions'} <i /> {duration(todayMinutes)}
      </p>
      <div className="ft-settings">
        <button
          role="switch"
          aria-checked={data.autoBreak}
          onClick={() => update((s) => ({ ...s, autoBreak: !s.autoBreak }))}
        >
          Auto-start break <span />
        </button>
        <button
          role="switch"
          aria-checked={data.sound}
          onClick={() => {
            if (!data.sound) focus.unlock()
            update((s) => ({ ...s, sound: !s.sound }))
          }}
        >
          Completion sound <span />
        </button>
      </div>
      <SessionTasks focus={focus} />
    </div>
  )
}

const sessionDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function FocusHistory({ focus }: FocusProps) {
  const {
    todayMinutes,
    todayCount,
    totalMinutes,
    data: { history },
  } = focus
  const [limit, setLimit] = useState(5)
  return (
    <section className="ft-history" aria-label="Focus history">
      <h2>Focus history</h2>
      <dl>
        <div>
          <dt>Focused today</dt>
          <dd>{duration(todayMinutes)}</dd>
        </div>
        <div>
          <dt>Sessions today</dt>
          <dd>{todayCount}</dd>
        </div>
        <div>
          <dt>Total focus time</dt>
          <dd>{duration(totalMinutes)}</dd>
        </div>
        <div>
          <dt>Total sessions</dt>
          <dd>{history.length}</dd>
        </div>
      </dl>
      {!history.length ? (
        <div className="ft-empty">
          <Timer size={19} /> Complete a focus session to see it here.
        </div>
      ) : (
        <ol>
          {history.slice(0, limit).map((session) => (
            <li key={session.at}>
              <span>
                <Target size={17} />
              </span>
              <div>
                <strong>{session.task || modes[session.mode]}</strong>
                <small>
                  {session.task && modes[session.mode] + ' · '}
                  <time dateTime={new Date(session.at).toISOString()}>{sessionDate.format(session.at)}</time>
                </small>
              </div>
              <b>{duration(session.minutes)}</b>
            </li>
          ))}
        </ol>
      )}
      {history.length > limit && <button onClick={() => setLimit((n) => n + 5)}>Show more sessions</button>}
    </section>
  )
}
