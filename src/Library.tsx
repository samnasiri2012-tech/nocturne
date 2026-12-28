import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import {
  ArrowRight,
  AudioLines,
  BookmarkPlus,
  Compass,
  Copy,
  Download,
  Pencil,
  Play,
  Shuffle,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { WorldGrid, type BrowseProps } from './Discover'
import { FocusHistory, type useFocus } from './Focus'
import { IconButton, type DialogInfo } from './UI'
import { asset } from './media'
import {
  activeCount,
  channels,
  exportBackup,
  importBackup,
  thumbnail,
  uid,
  worlds,
  type Library,
  type Preset,
} from './worlds'
import './library.css'

const tabs = ['All', 'Favorites', 'Presets', 'Sound mixes', 'Recent', 'Focus history'] as const
type Tab = (typeof tabs)[number]
type Props = {
  library: Library
  setLibrary: Dispatch<SetStateAction<Library>>
  browse: BrowseProps
  focus: ReturnType<typeof useFocus>
  openMixer: () => void
  load: (item: Preset) => void
  save: () => void
  notify: (message: string) => void
  dialog: (model: DialogInfo) => void
  initialTab?: Tab
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 5) return 'A quiet night'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function EmptyShelf({
  tab,
  browse,
  openMixer,
}: Pick<Props, 'browse' | 'openMixer'> & { tab: Exclude<Tab, 'Focus history'> }) {
  const views = {
    All: {
      scene: 1,
      title: 'Keep your favorite worlds close.',
      body: 'Tap the heart on a world to keep it here. Save a preset to return to the same light, weather and sounds.',
      action: browse.explore,
      label: 'Explore worlds',
      icon: Compass,
    },
    Favorites: {
      scene: 6,
      title: 'Find a place to come back to.',
      body: 'Use the heart on any environment to add it to your favorites.',
      action: browse.explore,
      label: 'Explore worlds',
      icon: Compass,
    },
    Presets: {
      scene: 2,
      title: 'Save the whole atmosphere.',
      body: 'Choose a world and adjust the weather, light and sound. Save a preset to bring it all back in one click.',
      action: browse.explore,
      label: 'Choose a world',
      icon: Compass,
    },
    'Sound mixes': {
      scene: 4,
      title: 'Create your first sound mix.',
      body: 'Layer waves, wind or a little music. Save the mix to use those sounds in any world.',
      action: openMixer,
      label: 'Open mixer',
      icon: AudioLines,
    },
    Recent: {
      scene: 7,
      title: 'Where will you go first?',
      body: 'The worlds you enter will appear here, with your most recent visit first.',
      action: browse.surprise,
      label: 'Surprise me',
      icon: Shuffle,
    },
  }
  const { scene, title, body, action, label, icon: Icon } = views[tab]
  return (
    <section className="lb-welcome">
      <img alt="" src={asset(`./scenes/${scene}.webp`)} />
      <h2>{title}</h2>
      <p>{body}</p>
      <button className="soft" onClick={action}>
        <Icon size={17} />
        {label}
      </button>
    </section>
  )
}

function description(item: Preset) {
  const n = activeCount(item)
  if (item.kind === 'preset') return `${worlds[item.index].name} · ${n} ${n === 1 ? 'sound' : 'sounds'}`
  const active = channels.filter((_, i) => item.enabled[i] && item.levels[i] > 0)
  if (!n) return 'All sounds off'
  return (
    active
      .slice(0, 3)
      .map((c) => c.name)
      .join(', ') + (n > 3 ? ` +${n - 3}` : '')
  )
}

type ItemProps = Pick<Props, 'setLibrary' | 'load' | 'dialog' | 'notify'>
function SavedItems({ items, load, setLibrary, dialog, notify }: ItemProps & { items: Preset[] }) {
  const [limit, setLimit] = useState(6)
  const mix = items[0].kind === 'mix'
  const noun = mix ? 'sound mix' : 'preset'

  function rename(item: Preset) {
    dialog({
      title: 'Rename ' + noun,
      value: item.name,
      action(name) {
        setLibrary((s) => ({ ...s, presets: s.presets.map((p) => (p.id === item.id ? { ...p, name } : p)) }))
        notify('Name updated')
      },
    })
  }

  function duplicate(item: Preset) {
    const names = new Set(items.map((p) => p.name))
    let name = '',
      number = 1
    do {
      const suffix = number === 1 ? ' copy' : ' copy ' + number
      name = item.name.slice(0, 60 - suffix.length).trimEnd() + suffix
      number++
    } while (names.has(name))
    const copy = { ...item, name, id: uid() }
    setLibrary((s) => ({ ...s, presets: [copy, ...s.presets] }))
    notify(mix ? 'Sound mix duplicated' : 'Preset duplicated')
  }

  function remove(item: Preset) {
    dialog({
      title: 'Delete ' + noun + '?',
      body: `“${item.name}” will be removed from this library. This can’t be undone.`,
      action() {
        setLibrary((s) => ({ ...s, presets: s.presets.filter((p) => p.id !== item.id) }))
        notify(mix ? 'Sound mix deleted' : 'Preset deleted')
      },
    })
  }

  return (
    <section>
      <h2>{mix ? 'Saved sound mixes' : 'Atmosphere presets'}</h2>
      <ul className="lb-list">
        {items.slice(0, limit).map((item) => (
          <li key={item.id}>
            <button className="lb-load" aria-label={'Load ' + item.name} onClick={() => load(item)}>
              <span className="lb-cover">
                <img alt="" loading="lazy" src={thumbnail(item.index)} />
                <Play size={16} fill="currentColor" />
              </span>
              <span className="lb-name">
                <strong>{item.name}</strong>
                <small>{description(item)}</small>
              </span>
              <span className="lb-levels" aria-hidden="true">
                {item.levels.map((level, i) => (
                  <i key={i} style={{ height: (item.enabled[i] ? level : 0) + '%' }} />
                ))}
              </span>
              <span className="lb-volume" title="Master volume">
                {item.master ? <Volume2 size={16} /> : <VolumeX size={16} />}
                {Math.round(item.master)}%
              </span>
            </button>
            <div className="lb-tools">
              <IconButton icon={Pencil} size={16} label={'Rename ' + item.name} action={() => rename(item)} />
              <IconButton
                icon={Copy}
                size={16}
                label={'Duplicate ' + item.name}
                action={() => duplicate(item)}
              />
              <IconButton icon={Trash2} size={16} label={'Delete ' + item.name} action={() => remove(item)} />
            </div>
          </li>
        ))}
      </ul>
      {items.length > limit && (
        <button className="link" onClick={() => setLimit((n) => n + 6)}>
          Show more {mix ? 'mixes' : 'presets'}
        </button>
      )}
    </section>
  )
}

// IDs are regenerated on import. Compare the content instead, so repeating
// an import is harmless and same-name presets with different settings survive.
function signature(p: Preset) {
  return JSON.stringify([p.kind, p.name, p.index, p.master, p.enabled, p.levels, p.weather])
}

export function LibraryPage(props: Props) {
  const { library, setLibrary, browse, openMixer, save, notify, focus, initialTab = 'All' } = props
  const [tab, setTab] = useState<Tab>(initialTab)
  const fileInput = useRef<HTMLInputElement>(null)
  const savedCount = useRef(library.presets.length)
  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])
  useEffect(() => {
    if (library.presets.length > savedCount.current && tab !== 'All') {
      setTab(library.presets[0].kind === 'mix' ? 'Sound mixes' : 'Presets')
    }
    savedCount.current = library.presets.length
  }, [library.presets, tab])

  const presets = library.presets.filter((p) => p.kind === 'preset')
  const mixes = library.presets.filter((p) => p.kind === 'mix')
  const visible = (name: Tab) => tab === 'All' || tab === name
  const favorites = visible('Favorites') && library.favorites.length > 0
  const recent = visible('Recent') && library.recent.length > 0
  const showPresets = visible('Presets') && presets.length > 0
  const showMixes = visible('Sound mixes') && mixes.length > 0
  const empty = !favorites && !recent && !showPresets && !showMixes

  async function readFile(file: File) {
    try {
      const imported = await importBackup(file)
      if (!imported.length) return notify('This backup contains no presets or mixes.')
      const known = new Map<string, number>()
      for (const p of library.presets) {
        const key = signature(p)
        known.set(key, (known.get(key) ?? 0) + 1)
      }
      const fresh = imported.filter((p) => {
        const key = signature(p)
        const count = known.get(key) ?? 0
        if (!count) return true
        known.set(key, count - 1)
        return false
      })
      if (!fresh.length) return notify('Everything in this backup is already in your library.')
      if (fresh.length + library.presets.length > 2000)
        return notify('Import would exceed 2,000 saved items. Remove some items first.')
      setLibrary((s) => ({ ...s, presets: [...fresh, ...s.presets] }))
      setTab('All')
      notify(`Imported ${fresh.length} ${fresh.length === 1 ? 'item' : 'items'}`)
    } catch {
      notify(
        file.size > 5_000_000
          ? 'Choose a backup under 5 MB.'
          : 'Could not read this file. Choose a NOCTURNE JSON backup.',
      )
    }
  }

  function download() {
    try {
      exportBackup(library.presets)
    } catch {
      notify('Could not export your library. Check browser download permissions.')
    }
  }

  return (
    <div className="wrap page lb">
      <div className="eyebrow">{greeting()}</div>
      <div className="sectionTitle lb-heading">
        <h1>My Library</h1>
        <div className="row lb-backup">
          <input
            type="file"
            hidden
            accept=".json,application/json"
            ref={fileInput}
            aria-label="Import presets and mixes from JSON"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0]
              e.currentTarget.value = ''
              if (file) void readFile(file)
            }}
          />
          <button
            className="soft"
            onClick={() => fileInput.current?.click()}
            title="Import presets and sound mixes from JSON"
            aria-label="Import JSON"
          >
            <Upload size={16} />
            <span>Import</span>
          </button>
          <button
            className="soft"
            onClick={download}
            disabled={!library.presets.length}
            title={
              library.presets.length
                ? 'Export presets and sound mixes as JSON'
                : 'Save a preset or mix to export it'
            }
            aria-label="Export JSON"
          >
            <Download size={16} />
            <span>Export</span>
          </button>
          <button className="solid" title="Save your current atmosphere" onClick={save}>
            <BookmarkPlus size={17} />
            Save preset
          </button>
        </div>
      </div>
      <div className="pills lb-tabs" role="group" aria-label="Library sections">
        {tabs.map((name) => (
          <button key={name} aria-pressed={name === tab} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="lb-sections" key={tab}>
        {empty && tab !== 'Focus history' && <EmptyShelf tab={tab} browse={browse} openMixer={openMixer} />}
        {showPresets && <SavedItems {...props} key="presets" items={presets} />}
        {showMixes && <SavedItems {...props} key="mixes" items={mixes} />}
        {favorites && (
          <section>
            <div className="sectionTitle">
              <h2>Favorite environments</h2>
              <button className="link" onClick={browse.explore}>
                Explore worlds <ArrowRight size={16} />
              </button>
            </div>
            <WorldGrid {...browse} indices={library.favorites} compact />
          </section>
        )}
        {recent && (
          <section>
            <h2>Recently visited</h2>
            <WorldGrid {...browse} indices={library.recent} compact />
          </section>
        )}
        {visible('Focus history') && <FocusHistory focus={focus} />}
      </div>
    </div>
  )
}
