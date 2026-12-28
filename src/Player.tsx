import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  BookmarkPlus,
  CloudSun,
  EyeOff,
  Maximize,
  Minimize,
  Moon,
  Settings2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersVertical,
  Timer,
} from 'lucide-react'
import { Clock, Equalizer, Favorite, IconButton } from './UI'
import { Master, PlayButton, type Panel, type Playback } from './Panels'
import { worlds } from './worlds'

export function Fullscreen({ full, toggle }: { full: boolean; toggle: () => void }) {
  return (
    <IconButton
      icon={full ? Minimize : Maximize}
      label={full ? 'Exit fullscreen' : 'Fullscreen'}
      action={toggle}
    />
  )
}
type Props = {
  full: boolean
  toggle: () => void
  playing: Playback
  active: boolean
  index: number
  step: (n: number) => void
  open: (p: Panel) => void
  exit: () => void
  liked: boolean
  like: () => void
  zen: boolean
  setZen: (z: boolean) => void
  random: () => void
  save: () => void
  clock24: boolean
  sleep: number
  session: string
  children?: ReactNode
}
export function Player({
  full,
  toggle,
  playing,
  active,
  index,
  step,
  open,
  exit,
  liked,
  like,
  zen,
  setZen,
  random,
  save,
  clock24,
  sleep,
  session,
}: Props) {
  const [idle, setIdle] = useState(false)
  const name = worlds[index].name
  useEffect(() => {
    let timer = 0
    const wake = () => {
      setIdle(false)
      clearTimeout(timer)
      if (!active && !zen) timer = window.setTimeout(() => setIdle(true), 4900)
    }
    const events = ['pointermove', 'pointerdown', 'keydown', 'focusin', 'touchstart']
    events.forEach((k) => window.addEventListener(k, wake))
    wake()
    return () => {
      clearTimeout(timer)
      events.forEach((k) => window.removeEventListener(k, wake))
    }
  }, [active, zen, index])
  const hidden = idle || zen
  return (
    <div className={'player' + (hidden ? ' hidden' : '') + (zen ? ' zen' : '')}>
      <div className="zenTouch" onClick={() => zen && setZen(false)} />
      <div className="playerBar" inert={zen}>
        <button className="soft" aria-label="Back" onClick={exit}>
          <ArrowLeft size={18} /> <span>Back</span>
        </button>
        <div className="timeBlock">
          <Clock clock24={clock24} />
          {session && (
            <button onClick={() => open('focus')}>
              <Timer size={16} />
              {session}
            </button>
          )}
        </div>
        <div className="utility">
          <IconButton icon={Shuffle} label="Random environment" action={random} />
          <IconButton icon={BookmarkPlus} label="Save preset" action={save} />
          <IconButton icon={Moon} label="Sleep timer" action={() => open('sleep')} active={sleep > 0} />
          <IconButton icon={Settings2} label="Settings" action={() => open('options')} />
        </div>
      </div>
      <div className="dock" inert={zen}>
        <div className="transport">
          <IconButton icon={SkipBack} label="Previous environment" size={18} action={() => step(-1)} fill />
          <PlayButton {...playing} />
          <IconButton icon={SkipForward} label="Next environment" size={18} action={() => step(1)} fill />
        </div>
        <div className="track">
          <span key={name} aria-live="polite">
            {name}
          </span>
          <small>
            <Equalizer playing={playing.playing && !playing.muted && !!playing.master && !playing.silent} />{' '}
            {playing.silent
              ? 'All sounds off'
              : playing.playing
                ? playing.muted || !playing.master
                  ? 'Muted'
                  : 'Playing'
                : 'Paused'}
          </small>
        </div>
        <Master {...playing} />
        <div className="dockTools">
          <IconButton icon={SlidersVertical} label="Sound mixer" action={() => open('mixer')} />
          <IconButton icon={CloudSun} label="Weather and light" action={() => open('weather')} />
          <IconButton icon={Timer} label="Focus timer" active={!!session} action={() => open('focus')} />
          <Favorite name={name} on={liked} action={like} />
          <Fullscreen full={full} toggle={toggle} />
          <IconButton icon={EyeOff} label="Zen Mode" action={() => setZen(true)} />
        </div>
      </div>
    </div>
  )
}
