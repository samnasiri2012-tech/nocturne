import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect, useCallback } from 'react'
import { ChevronRight, Headphones, Menu, Settings, Timer, Volume2, VolumeX } from 'lucide-react'
import { Scene } from './Scene'
import { FocusPanel, useFocus } from './Focus'
import { audio } from './audio'
import { asset } from './media'
import {
  activeCount,
  newSound,
  newWorld,
  readLibrary,
  readSession,
  thumbnail,
  uid,
  worlds,
  type Atmosphere,
  type Preset,
  type Sound,
} from './worlds'
import { Clock, IconButton, Logo, Overlay, Prompt, Toast, type DialogInfo } from './UI'
import { Below, Environments, Hero, type BrowseProps } from './Discover'
import { Fullscreen, Player } from './Player'
import {
  Mixer,
  PreferencesForm,
  Shortcuts,
  Sleep,
  titles,
  WeatherPanel,
  type Playback,
  type Panel,
} from './Panels'
import { LibraryPage } from './Library'
import './style.css'

const paths = {
  discover: 'Discover',
  environments: 'Environments',
  library: 'My Library',
  settings: 'Settings',
  player: 'Player',
}
type Page = keyof typeof paths
function route(): Page {
  const key = location.hash.slice(1)
  return Object.hasOwn(paths, key) ? (key as Page) : 'discover'
}
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const navItems = ['discover', 'environments', 'library'] as const

function App() {
  const [page, setPage] = useState(route)
  const [lib, setLib] = useState(readLibrary)
  const [mixTab, setMixTab] = useState(false)
  const [state, setState] = useState<Atmosphere>(readSession)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [parent, setParent] = useState<Panel | null>(null)
  const [dialog, setDialog] = useState<DialogInfo | null>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [zen, setZen] = useState(false)
  const [fullscreen, setFull] = useState(!!document.fullscreenElement)
  const [virtualFull, setVirtual] = useState(false)
  const [systemMotion, setSystemMotion] = useState(motion.matches)
  const [message, setMessage] = useState('')
  const [deadline, setDeadline] = useState<number | null>(null)
  const [remaining, setRemaining] = useState(0)
  const lastPage = useRef<Page>('discover')
  const noticeTimer = useRef(0)
  const resetting = useRef(false)
  const savedLibrary = useRef(lib)
  const touchOrigin = useRef<{ x: number; y: number } | null>(null)
  const { index, master, levels, enabled, weather } = state
  const prefs = lib.preferences
  const reduced = systemMotion || prefs.reduced
  const player = page === 'player'
  const onStage = player || page === 'discover'

  const notify = useCallback((s: string) => {
    clearTimeout(noticeTimer.current)
    setMessage(s)
    noticeTimer.current = window.setTimeout(() => setMessage(''), 2800)
  }, [])
  const unlock = useCallback(() => {
    audio.unlock().catch(() => {
      setPlaying(false)
      notify('Audio is unavailable. Allow sound in this browser and try again.')
    })
  }, [notify])
  const focus = useFocus({
    notify,
    unlock,
    chime: () => audio.chime(),
    confirm: (title, body, action) => setDialog({ title, body, action }),
  })
  useEffect(() => {
    const first = new Image()
    first.src = asset('./scenes/' + index + '.webp')
    void Promise.race([
      Promise.all([first.decode(), document.fonts.ready]),
      new Promise((r) => setTimeout(r, 2300)),
    ])
      .catch(() => {})
      .then(() => {
        const el = document.getElementById('curtain')
        if (el) {
          el.style.opacity = '0'
          setTimeout(() => el.remove(), 500)
        }
      })
    const fs = () => setFull(!!document.fullscreenElement)
    const changes = () => setSystemMotion(motion.matches)
    document.addEventListener('fullscreenchange', fs)
    motion.addEventListener('change', changes)
    function sync() {
      setPage(route())
      setPanel(null)
      setDialog(null)
      setZen(false)
      setMixTab(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', sync)
    return () => {
      document.removeEventListener('fullscreenchange', fs)
      motion.removeEventListener('change', changes)
      window.removeEventListener('popstate', sync)
      audio.dispose()
    }
  }, [])
  useEffect(() => {
    document.body.classList.toggle('still', reduced)
  }, [reduced])
  useEffect(() => {
    const save = () => {
      if (resetting.current) return
      try {
        sessionStorage.setItem('nocturne.current', JSON.stringify(state))
      } catch {
        /* Optional session cache */
      }
    }
    const id = setTimeout(save, 120)
    window.addEventListener('pagehide', save)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pagehide', save)
    }
  }, [state])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== 'nocturne.library' && event.key !== null) return
      const data = readLibrary()
      savedLibrary.current = data
      setLib(data)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  useEffect(() => {
    if (savedLibrary.current === lib) return
    try {
      localStorage.setItem('nocturne.library', JSON.stringify(lib))
      savedLibrary.current = lib
    } catch {
      notify('Storage unavailable. Changes will only last until this tab closes.')
    }
  }, [lib, notify])
  useEffect(() => {
    audio.set(
      playing,
      muted,
      master,
      levels.map((n, i) => (enabled[i] ? n : 0)),
    )
  }, [playing, muted, master, levels, enabled])
  useEffect(() => {
    audio.scheduleSleep(deadline)
    if (!deadline) {
      setRemaining(0)
      return
    }
    const tick = () => {
      const left = deadline - Date.now()
      setRemaining(Math.max(0, left))
      if (left <= 0) {
        setPlaying(false)
        setDeadline(null)
        notify('Sleep timer finished. Audio paused.')
      }
    }
    tick()
    const t = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline, notify])

  function navigate(to: Page, showMixes = false) {
    if (to === 'player' && !player) lastPage.current = page
    setZen(false)
    setMixTab(showMixes)
    setPanel(null)
    setParent(null)
    if (page !== to) history.pushState(null, '', '#' + to)
    setPage(to)
    window.scrollTo(0, 0)
  }
  const close = () => {
    setPanel(null)
    setParent(null)
  }
  function open(to: Panel) {
    setParent(null)
    setZen(false)
    setPanel(to)
  }
  function togglePanel(to: Panel) {
    if (panel === to) close()
    else open(to)
  }
  function showZen(z: boolean) {
    if (z && !player) navigate('player')
    close()
    setZen(z)
    if (z) notify('Zen Mode · Tap anywhere or press Z to return')
  }
  function toggleFull() {
    if (virtualFull) {
      setVirtual(false)
      return
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => notify('Use your browser to exit fullscreen.'))
      return
    }
    const fallback = () => {
      if (!player) navigate('player')
      setVirtual(true)
      notify('Using the full window. This browser limits fullscreen.')
    }
    if (!document.fullscreenEnabled) fallback()
    else void document.documentElement.requestFullscreen().catch(fallback)
  }
  function updateVolume(n: number) {
    setState((s) => ({ ...s, master: n }))
    setMuted(false)
  }
  function start() {
    unlock()
    setPlaying(true)
  }
  function togglePlay() {
    if (playing) setPlaying(false)
    else start()
  }
  function toggleMute() {
    if (muted || !master) {
      if (!master) updateVolume(55)
      setMuted(false)
    } else setMuted(true)
  }
  const playback: Playback = {
    playing,
    muted,
    toggleMute,
    togglePlay,
    master,
    volume: updateVolume,
    silent: activeCount(state) === 0,
  }
  function headerSound() {
    if (playback.silent) {
      open('mixer')
      notify('Enable a sound to start listening.')
      return
    }
    if (!playing) {
      if (!master) updateVolume(55)
      setMuted(false)
      start()
    } else toggleMute()
  }
  function changeSound(sound: Sound) {
    setState((s) => ({ ...s, ...sound }))
    if (!playing && activeCount(sound) > 0) start()
  }
  function recent(n: number) {
    setLib((l) => ({ ...l, recent: [n, ...l.recent.filter((i) => i !== n)] }))
  }
  function select(n: number) {
    if (index !== n) setState(newWorld(n, master))
    if (player) recent(n)
  }
  function step(delta: number) {
    if (!onStage) navigate('discover')
    select((index + delta + 8) % 8)
  }
  const randomIndex = () => (index + 1 + Math.floor(Math.random() * 7)) % 8
  function enter(n: number, content?: Atmosphere) {
    if (content) setState(content)
    else if (n !== index) setState(newWorld(n, master))
    recent(n)
    if (!player) navigate('player')
    start()
  }
  function like(n: number) {
    const added = !lib.favorites.includes(n)
    setLib((l) => ({ ...l, favorites: added ? [n, ...l.favorites] : l.favorites.filter((i) => i !== n) }))
    notify(added ? 'Added to favorites' : 'Removed from favorites')
  }
  const browse: BrowseProps = {
    favorites: lib.favorites,
    like,
    explore: () => navigate('environments'),
    enter,
    surprise: () => enter(randomIndex()),
    playMix: (item) => enter(item.index, { ...newWorld(item.index), ...newSound(item.sound, master) }),
  }
  function save(kind: 'preset' | 'mix' = 'preset') {
    const label = kind === 'preset' ? 'preset' : 'mix'
    setDialog({
      title: 'Save ' + label,
      value: worlds[index].name + (kind === 'mix' ? ' mix' : ''),
      action: (name: string) => {
        setLib((l) => ({ ...l, presets: [{ ...state, id: uid(), name, kind }, ...l.presets] }))
        notify('Saved to My Library')
      },
    })
  }
  function load(item: Preset) {
    const { name, kind, id, ...data } = item
    setMuted(false)
    if (kind === 'mix')
      enter(index, { ...state, master: data.master, enabled: data.enabled, levels: data.levels })
    else enter(data.index, data)
    notify('Loaded ' + name)
  }
  function reset() {
    setDialog({
      title: 'Reset all data?',
      body: 'Permanently remove your presets, mixes, favorites, focus sessions, tasks and settings from this browser?',
      action: () => {
        try {
          localStorage.removeItem('nocturne.library')
          localStorage.removeItem('nocturne.focus')
          sessionStorage.removeItem('nocturne.current')
          resetting.current = true
          audio.dispose()
          history.replaceState(null, '', '#discover')
          location.reload()
        } catch {
          notify('Could not clear browser storage.')
        }
      },
    })
  }
  function schedule(minutes: number) {
    setDeadline(minutes ? Date.now() + minutes * 60000 : null)
    if (minutes && !playing) start()
    close()
    notify(minutes ? 'Audio will fade out in ' + minutes + ' min' : 'Sleep timer cancelled')
  }

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || dialog || e.repeat) return
      const target = e.target as HTMLElement
      const k = e.key.toLowerCase()
      if (k === 'escape') {
        if (panel) return
        if (zen) showZen(false)
        else if (virtualFull) setVirtual(false)
        else if (player) navigate(lastPage.current)
        return
      }
      if (
        target.closest('input,textarea,select,[contenteditable=true]') ||
        (k === ' ' && target.closest('button,a'))
      )
        return
      const shortcuts: Record<string, () => void> = {
        ' ': togglePlay,
        m: toggleMute,
        f: toggleFull,
        z: () => showZen(!zen),
        t: () => togglePanel('focus'),
        s: () => togglePanel('mixer'),
        arrowleft: () => step(-1),
        arrowright: () => step(1),
        '?': () => togglePanel('keys'),
      }
      if (Object.hasOwn(shortcuts, k)) {
        e.preventDefault()
        shortcuts[k]()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const settings = (
    <PreferencesForm
      prefs={prefs}
      remaining={remaining}
      reset={reset}
      update={(preferences) => setLib((l) => ({ ...l, preferences }))}
      open={(to) => {
        open(to)
        if (panel === 'options') setParent('options')
      }}
    />
  )
  const full = { full: fullscreen || virtualFull, toggle: toggleFull }
  const sound = playing && !muted && !!master && !playback.silent
  const home = () => navigate('discover')
  function nav(mobile = false) {
    return (
      <>
        {navItems.map((p) => (
          <button key={p} aria-current={page === p ? 'page' : undefined} onClick={() => navigate(p)}>
            {paths[p]}
            {mobile && <ChevronRight />}
          </button>
        ))}
        <button onClick={() => open('focus')}>
          Focus{focus.running && <span>{focus.label}</span>}
          {mobile && <Timer />}
        </button>
      </>
    )
  }
  const header = (
    <header className={'siteHeader' + (page === 'discover' ? ' heroHeader' : '')}>
      <Logo home={home} />
      <nav aria-label="Main">{nav()}</nav>
      <div className="utility">
        <IconButton
          icon={Settings}
          label="Settings"
          active={page === 'settings'}
          action={() => navigate('settings')}
        />
        <IconButton
          icon={sound ? Volume2 : VolumeX}
          label={sound ? 'Mute' : 'Enable sound'}
          action={headerSound}
        />
        <Fullscreen {...full} />
        <IconButton cls="hamburger" icon={Menu} label="Menu" action={() => open('menu')} />
      </div>
    </header>
  )
  return (
    <>
      {onStage ? (
        <main
          className={'stage' + (player ? ' immersive' : '')}
          onTouchStart={(event) => {
            const { clientX: x, clientY: y } = event.touches[0]
            const control = (event.target as HTMLElement).closest('button,input,.dock,.playerBar,.siteHeader')
            touchOrigin.current = !control && !zen && event.touches.length === 1 ? { x, y } : null
          }}
          onTouchCancel={() => {
            touchOrigin.current = null
          }}
          onTouchEnd={(event) => {
            const origin = touchOrigin.current
            touchOrigin.current = null
            if (!origin) return
            const { clientX, clientY } = event.changedTouches[0]
            const dx = clientX - origin.x
            if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(clientY - origin.y) * 1.8) step(dx < 0 ? 1 : -1)
          }}
        >
          <Scene index={index} weather={weather} lowPower={prefs.lowPower} reduced={reduced} />
          <div className="scrim" />
          {player ? (
            <Player
              {...full}
              playing={playback}
              active={!!(panel || dialog)}
              index={index}
              step={step}
              open={open}
              exit={() => navigate(lastPage.current)}
              liked={lib.favorites.includes(index)}
              like={() => like(index)}
              zen={zen}
              setZen={showZen}
              random={() => select(randomIndex())}
              save={() => save()}
              clock24={prefs.clock24}
              sleep={remaining}
              session={focus.running ? focus.label : ''}
            />
          ) : (
            <>
              {header}
              <Hero index={index} select={select} {...browse} />
            </>
          )}
        </main>
      ) : (
        <>
          <div className="pageBg" style={{ backgroundImage: 'url(' + thumbnail(index) + ')' }} />
          {header}
          <main key={page + (mixTab ? 'mix' : '')}>
            {page === 'environments' && <Environments {...browse} />}
            {page === 'library' && (
              <LibraryPage
                initialTab={mixTab ? 'Sound mixes' : 'All'}
                library={lib}
                setLibrary={setLib}
                browse={browse}
                focus={focus}
                openMixer={() => open('mixer')}
                load={load}
                save={() => save()}
                notify={notify}
                dialog={setDialog}
              />
            )}
            {page === 'settings' && (
              <div className="page wrap settingsPage">
                <div className="eyebrow">Preferences</div>
                <div className="sectionTitle">
                  <h1>Settings</h1>
                  <Clock clock24={prefs.clock24} />
                </div>
                {settings}
              </div>
            )}
          </main>
        </>
      )}
      {page === 'discover' && <Below {...browse} />}
      {!player && (
        <footer className="wrap">
          <Logo home={home} />
          <div className="row">
            <button onClick={() => open('keys')}>Shortcuts</button>
            <button onClick={() => navigate('settings')}>Settings</button>
            <Clock clock24={prefs.clock24} />
          </div>
        </footer>
      )}
      {panel && (
        <Overlay
          key={panel}
          title={titles[panel]}
          cls={panel}
          close={close}
          back={parent ? () => open(parent) : undefined}
        >
          {panel === 'menu' && (
            <nav className="mobileNav">
              {nav(true)}
              <button onClick={() => navigate('settings')}>
                Settings
                <Settings />
              </button>
              <button onClick={() => open('mixer')}>
                Sound mixer
                <Headphones />
              </button>
              <button onClick={toggleFull}>
                {full.full ? 'Exit fullscreen' : 'Fullscreen'}
                <ChevronRight />
              </button>
            </nav>
          )}
          {panel === 'mixer' && (
            <Mixer
              state={state}
              update={changeSound}
              save={save}
              playback={playback}
              library={() => navigate('library', true)}
            />
          )}
          {panel === 'weather' && (
            <WeatherPanel
              state={state}
              update={(w) => setState((s) => ({ ...s, weather: w }))}
              save={() => save()}
              reduced={reduced}
            />
          )}
          {panel === 'focus' && <FocusPanel focus={focus} />}
          {panel === 'options' && settings}
          {panel === 'sleep' && <Sleep remaining={remaining} schedule={schedule} />}
          {panel === 'keys' && <Shortcuts />}
        </Overlay>
      )}
      {dialog && <Prompt model={dialog} close={() => setDialog(null)} />}
      {message && <Toast key={message} message={message} />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
