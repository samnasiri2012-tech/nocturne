import { useState } from 'react'
import {
  AudioLines,
  BookmarkPlus,
  ChevronRight,
  CloudFog,
  CloudRain,
  FastForward,
  Focus,
  Blend,
  Keyboard,
  Library,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shuffle,
  Snowflake,
  Sparkles,
  Sun,
  ThermometerSun,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { IconButton, Equalizer, Range, Switch } from './UI'
import {
  channels,
  worlds,
  type Atmosphere,
  type Sound,
  type Preferences,
  randomSound,
  newSound,
  activeCount,
} from './worlds'
import { defaults, relevant, type Weather } from './Scene'

export type Panel = 'mixer' | 'weather' | 'focus' | 'keys' | 'sleep' | 'menu' | 'options'
export const titles: Record<Panel, string> = {
  mixer: 'Sound mixer',
  weather: 'Weather & light',
  focus: 'Focus',
  keys: 'Keyboard shortcuts',
  sleep: 'Sleep timer',
  menu: 'Menu',
  options: 'Settings',
}
export type Playback = {
  playing: boolean
  muted: boolean
  silent: boolean
  togglePlay: () => void
  toggleMute: () => void
  master: number
  volume: (n: number) => void
}
export function PlayButton({ playing, togglePlay }: Playback) {
  return (
    <IconButton
      icon={playing ? Pause : Play}
      fill
      label={playing ? 'Pause audio' : 'Play audio'}
      cls="play"
      action={togglePlay}
    />
  )
}
export function Master({ muted, toggleMute, master, volume }: Playback) {
  return (
    <div className="volume">
      <IconButton
        icon={muted || !master ? VolumeX : Volume2}
        label={muted || !master ? 'Unmute' : 'Mute'}
        action={toggleMute}
      />
      <Range label="Master volume" onChange={volume} value={master} />
    </div>
  )
}
export function Mixer({
  state,
  update,
  save,
  library,
  playback,
}: {
  state: Atmosphere
  update: (s: Sound) => void
  save: (kind: 'preset' | 'mix') => void
  library: () => void
  playback: Playback
}) {
  const { levels, enabled, master, index } = state
  function change(i: number, n?: number) {
    const next = [...levels],
      on = [...enabled]
    if (n !== undefined) {
      next[i] = n
      on[i] = n > 0
    } else {
      on[i] = !on[i]
      if (!next[i]) next[i] = 40
    }
    update({ master, levels: next, enabled: on })
  }
  return (
    <div className="mixer">
      <div className="master">
        <PlayButton {...playback} />
        <div>
          <small>Master volume</small>
          <Master {...playback} />
        </div>
        <output>{master}%</output>
      </div>
      <div className="split">
        <span>{activeCount(state)} sounds enabled</span>
        <div className="row">
          <IconButton
            label="Randomize mix"
            icon={Shuffle}
            size={17}
            action={() => update(randomSound(master))}
          />
          <IconButton
            label="Reset mixer"
            icon={RotateCcw}
            size={17}
            action={() => update(newSound(worlds[index].sound, master))}
          />
        </div>
      </div>
      <div className="channels">
        {channels.map(({ name, icon: Icon }, i) => (
          <div key={name} className={'channel' + (enabled[i] ? ' enabled' : '')}>
            <IconButton
              label={(enabled[i] ? 'Disable ' : 'Enable ') + name}
              icon={Icon}
              action={() => change(i)}
              active={enabled[i]}
            />
            <div className="channelInfo">
              <div className="split">
                <span>
                  {name}{' '}
                  {enabled[i] && <Equalizer playing={playback.playing && !playback.muted && master > 0} />}
                </span>
                <output>{levels[i]}%</output>
              </div>
              <Range label={name + ' volume'} value={levels[i]} onChange={(n) => change(i, n)} />
            </div>
          </div>
        ))}
      </div>
      <button className="link" onClick={library}>
        <Library size={17} />
        Open saved mixes
      </button>
      <div className="stickyActions">
        <button className="soft" onClick={() => save('mix')}>
          <Save size={16} />
          Save mix
        </button>
        <button className="solid" onClick={() => save('preset')}>
          <BookmarkPlus size={16} />
          Save preset
        </button>
      </div>
    </div>
  )
}
const weatherFields = {
  rain: { name: 'Rain intensity', icon: CloudRain },
  snow: { name: 'Snow intensity', icon: Snowflake },
  fog: { name: 'Fog density', icon: CloudFog },
  brightness: { name: 'Brightness', icon: Sun },
  temperature: { name: 'Color temperature', icon: ThermometerSun },
  particles: { name: 'Particle density', icon: Sparkles },
  speed: { name: 'Animation speed', icon: FastForward },
  grain: { name: 'Film grain', icon: Blend },
  vignette: { name: 'Vignette', icon: Focus },
}
export function WeatherPanel({
  state,
  update,
  save,
  reduced,
}: {
  state: Atmosphere
  update: (w: Weather) => void
  save: () => void
  reduced: boolean
}) {
  const { weather, index } = state
  return (
    <>
      <p className="hint">{worlds[index].name} · Visual effects only</p>
      {reduced && <p className="hint">Reduced motion is on. Effects will appear as still layers.</p>}
      {(Object.keys(weatherFields) as (keyof Weather)[])
        .filter((k) => relevant(index, k) && (!reduced || k !== 'speed'))
        .map((k) => {
          const { name, icon: Icon } = weatherFields[k]
          const value = weather[k]
          return (
            <div className="weatherLine" key={k}>
              <div className="split">
                <span className="row">
                  <Icon size={17} />
                  {name}
                </span>
                <output>
                  {k === 'temperature'
                    ? (value === 50 ? 'Neutral' : value < 50 ? 'Cool ' : 'Warm ') +
                      (value === 50 ? '' : Math.abs(value - 50) * 2 + '%')
                    : value + '%'}
                </output>
              </div>
              <Range label={name} value={value} onChange={(n) => update({ ...weather, [k]: n })} />
            </div>
          )
        })}
      <div className="stickyActions">
        <button className="soft" onClick={() => update(defaults(index))}>
          Restore defaults
        </button>
        <button className="solid" onClick={save}>
          <BookmarkPlus size={16} />
          Save preset
        </button>
      </div>
    </>
  )
}
export function Sleep({ remaining, schedule }: { remaining: number; schedule: (n: number) => void }) {
  const [minutes, set] = useState('30')
  return (
    <div className="sleep">
      <Moon size={36} />
      {remaining > 0 ? (
        <>
          <h3>{Math.ceil(remaining / 60000)} min left</h3>
          <p>Audio will fade out over the final 30 seconds.</p>
          <button className="soft" onClick={() => schedule(0)}>
            Cancel sleep timer
          </button>
        </>
      ) : (
        <>
          <p>Choose how long to listen. Your mix will gradually fade to silence in the last 30 seconds.</p>
          <div className="pills">
            {[15, 30, 45, 60].map((n) => (
              <button key={n} aria-pressed={String(n) === minutes} onClick={() => set(String(n))}>
                {n} min
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              schedule(+minutes)
            }}
          >
            <label className="field">
              Minutes
              <input
                type="number"
                min={1}
                max={720}
                value={minutes}
                onChange={(e) => set(e.target.value)}
                required
              />
            </label>
            <button className="solid">Start sleep timer</button>
          </form>
        </>
      )}
    </div>
  )
}
export function PreferencesForm({
  prefs,
  update,
  open,
  reset,
  remaining,
}: {
  prefs: Preferences
  update: (p: Preferences) => void
  open: (p: Panel) => void
  reset: () => void
  remaining: number
}) {
  return (
    <div className="preferences">
      <h3>Appearance</h3>
      <Switch
        label="Reduced motion"
        hint="Keep scenes still and simplify transitions. System preferences also apply."
        on={prefs.reduced}
        toggle={() => update({ ...prefs, reduced: !prefs.reduced })}
      />
      <Switch
        label="Low power mode"
        hint="Use fewer particles and render fewer frames."
        on={prefs.lowPower}
        toggle={() => update({ ...prefs, lowPower: !prefs.lowPower })}
      />
      <Switch
        label="24-hour clock"
        on={prefs.clock24}
        toggle={() => update({ ...prefs, clock24: !prefs.clock24 })}
      />
      <h3>Listening</h3>
      <button className="menuRow" onClick={() => open('mixer')}>
        <AudioLines />
        Sound mixer
        <ChevronRight />
      </button>
      <button className="menuRow" onClick={() => open('sleep')}>
        <Moon />
        Sleep timer{remaining > 0 && <small>{Math.ceil(remaining / 60000)} min left</small>}
        <ChevronRight />
      </button>
      <button className="menuRow" onClick={() => open('keys')}>
        <Keyboard />
        Keyboard shortcuts
        <ChevronRight />
      </button>
      <h3>Local storage</h3>
      <p className="hint">
        Your library, tasks and preferences live in this browser. Back up your mixes and presets from My
        Library.
      </p>
      <button className="link destructive" onClick={reset}>
        <Trash2 size={16} />
        Reset all data
      </button>
    </div>
  )
}
export function Shortcuts() {
  return (
    <div className="keys">
      {Object.entries({
        Space: 'Play or pause',
        M: 'Mute or unmute',
        F: 'Toggle fullscreen',
        Z: 'Toggle Zen Mode',
        T: 'Focus timer',
        S: 'Sound mixer',
        '← / →': 'Previous or next environment',
        Esc: 'Close panel or leave player',
        '?': 'Keyboard shortcuts',
      }).map(([key, label]) => (
        <div className="split" key={key}>
          {label}
          <kbd>{key}</kbd>
        </div>
      ))}
    </div>
  )
}
