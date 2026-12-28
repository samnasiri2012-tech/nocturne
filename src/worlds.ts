import {
  Bird,
  BookOpen,
  AudioLines,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  Coffee,
  Flame,
  Music2,
  Orbit,
  Radio,
  Snowflake,
  Sunset,
  Trees,
  Waves,
  WavesLadder,
  Wind,
  Leaf,
} from 'lucide-react'
import { defaults, type Weather } from './Scene'
import { asset } from './media'

export const channels = [
  { name: 'Gentle rain', icon: CloudDrizzle },
  { name: 'Heavy rain', icon: CloudRain },
  { name: 'Thunder', icon: CloudLightning },
  { name: 'Fireplace', icon: Flame },
  { name: 'Ocean waves', icon: Waves },
  { name: 'Wind', icon: Wind },
  { name: 'Forest birds', icon: Bird },
  { name: 'Flowing river', icon: WavesLadder },
  { name: 'Coffee shop', icon: Coffee },
  { name: 'White noise', icon: Radio },
  { name: 'Brown noise', icon: AudioLines },
  { name: 'Atmospheric music', icon: Music2 },
]
function mix(values: Record<number, number>) {
  return channels.map((_, i) => values[i] || 0)
}
export const worlds = [
  {
    name: 'Rainy Tokyo',
    icon: CloudRain,
    desc: 'Rain traces the glass high above the neon streets. Distant thunder rolls across the skyline.',
    sound: mix({ 0: 53, 1: 37, 2: 38, 10: 14 }),
    group: 'Indoors',
  },
  {
    name: 'Midnight Library',
    icon: BookOpen,
    desc: 'Take a seat among old books and candlelight. A fire crackles beneath the arched windows.',
    sound: mix({ 3: 77, 5: 12, 11: 23 }),
    group: 'Indoors',
  },
  {
    name: 'Forest Cabin',
    icon: Trees,
    desc: 'Follow a stream into the pines. Soft rain falls on the roof of a secluded cabin.',
    sound: mix({ 0: 40, 6: 32, 7: 58 }),
    group: 'Nature',
  },
  {
    name: 'Deep Space',
    icon: Orbit,
    desc: 'Drift in orbit above a distant planet, with a low, steady hum and slow, unfolding chords.',
    sound: mix({ 10: 48, 11: 67 }),
    group: 'Beyond',
  },
  {
    name: 'Ocean Retreat',
    icon: Waves,
    desc: 'Leave the doors open to the sea. Moonlit waves break on the sand just below your deck.',
    sound: mix({ 4: 78, 5: 18 }),
    group: 'Nature',
  },
  {
    name: 'Winter Lodge',
    icon: Snowflake,
    desc: 'Warm your hands by the fire as fresh snow settles on a silent mountain range.',
    sound: mix({ 3: 69, 5: 33, 10: 18 }),
    group: 'Indoors',
  },
  {
    name: 'Kyoto Garden',
    icon: Leaf,
    desc: 'Rest beside a garden stream as maple leaves turn in the air and birds call from the trees.',
    sound: mix({ 5: 13, 6: 45, 7: 66 }),
    group: 'Nature',
  },
  {
    name: 'Cloud Sanctuary',
    icon: Sunset,
    desc: 'Watch the last light spread across a sea of gold. A soft breeze carries music through the clouds.',
    sound: mix({ 5: 44, 11: 51 }),
    group: 'Beyond',
  },
]
export const collections = [
  {
    name: 'Late-night café',
    description: 'Gentle rain, coffee shop, soft music',
    index: 0,
    sound: mix({ 0: 48, 8: 60, 11: 35 }),
  },
  {
    name: 'Between the pages',
    description: 'Fireplace, wind, brown noise',
    index: 1,
    sound: mix({ 3: 57, 5: 20, 10: 48 }),
  },
  {
    name: 'Tidal drift',
    description: 'Ocean waves, white noise, soft music',
    index: 4,
    sound: mix({ 4: 62, 9: 14, 11: 45 }),
  },
]
export const thumbnail = (index: number) => asset('./scenes/' + index + '-sm.webp')
export type Sound = { levels: number[]; enabled: boolean[]; master: number }
export type Atmosphere = Sound & { index: number; weather: Weather }
export type Preset = Atmosphere & { id: string; name: string; kind: 'mix' | 'preset' }
export type Preferences = { lowPower: boolean; reduced: boolean; clock24: boolean }
export type Library = { favorites: number[]; recent: number[]; presets: Preset[]; preferences: Preferences }
export function newSound(values: number[], master = 62): Sound {
  return { levels: values.map((x) => x || 40), enabled: values.map((x) => x > 0), master }
}
export function newWorld(index: number, master = 62): Atmosphere {
  return { index, weather: defaults(index), ...newSound(worlds[index].sound, master) }
}
export function randomSound(master: number) {
  const values = mix({})
  const list = channels.map((_, i) => i)
  for (let n = 0; n < 3; n++)
    values[list.splice(Math.floor(Math.random() * list.length), 1)[0]] = Math.floor(Math.random() * 46) + 20
  return newSound(values, master)
}
export function activeCount(sound: Sound) {
  return sound.enabled.filter((on, i) => on && sound.levels[i] > 0).length
}
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2)
const validNumber = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100
const validWorld = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < worlds.length
function parsePreset(raw: unknown, imported: boolean): Preset {
  const p = raw as Preset
  if (
    !p ||
    !['mix', 'preset'].includes(p.kind) ||
    typeof p.name !== 'string' ||
    !p.name.trim() ||
    !validWorld(p.index) ||
    !validNumber(p.master) ||
    !Array.isArray(p.levels) ||
    p.levels.length !== 12 ||
    !p.levels.every(validNumber) ||
    !Array.isArray(p.enabled) ||
    p.enabled.length !== 12 ||
    !p.enabled.every((x) => typeof x === 'boolean') ||
    !p.weather
  )
    throw new Error('Invalid preset')
  const weather = defaults(p.index)
  for (const k of Object.keys(weather) as (keyof Weather)[]) {
    if (!validNumber(p.weather[k])) throw new Error('Invalid weather')
    weather[k] = p.weather[k]
  }
  return {
    kind: p.kind,
    id: imported || typeof p.id !== 'string' ? uid() : p.id,
    name: p.name.trim().slice(0, 60),
    index: p.index,
    master: p.master,
    levels: p.levels,
    enabled: p.enabled,
    weather,
  }
}
export async function importBackup(file: File) {
  if (file.size > 5000000) throw new Error('File too large')
  const data = JSON.parse(await file.text())
  if (data?.version !== 1 || !Array.isArray(data.presets) || data.presets.length > 2000)
    throw new Error('Invalid backup')
  return data.presets.map((item: unknown) => parsePreset(item, true)) as Preset[]
}
export function exportBackup(presets: Preset[]) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, presets }, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'nocturne-presets-' + new Date().toISOString().slice(0, 10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export function readLibrary(): Library {
  const empty = {
    favorites: [],
    recent: [],
    presets: [],
    preferences: { lowPower: false, reduced: false, clock24: false },
  }
  try {
    const data = JSON.parse(localStorage.getItem('nocturne.library') || 'null') as Library
    if (!data) return empty
    return {
      favorites: data.favorites.filter(validWorld),
      recent: data.recent.filter(validWorld),
      presets: data.presets.map((item) => parsePreset(item, false)),
      preferences: {
        lowPower: !!data.preferences.lowPower,
        reduced: !!data.preferences.reduced,
        clock24: !!data.preferences.clock24,
      },
    }
  } catch {
    return empty
  }
}

// Retain the open mix on reload within a tab. A new tab starts in Tokyo.
export function readSession(): Atmosphere {
  try {
    const data = JSON.parse(sessionStorage.getItem('nocturne.current') || 'null')
    if (data) {
      const { master, index, enabled, levels, weather } = parsePreset(
        { ...data, id: 'session', kind: 'preset', name: 'Current' },
        false,
      )
      return { master, index, enabled, levels, weather }
    }
  } catch {
    /* No session storage in some private browsing modes. */
  }
  return newWorld(0)
}
