import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { asset } from './media'
import './scene.css'

export type Weather = {
  rain: number
  snow: number
  fog: number
  brightness: number
  particles: number
  temperature: number
  grain: number
  speed: number
  vignette: number
}

export function relevant(index: number, key: keyof Weather) {
  if (key === 'rain') return [0, 2, 4, 6].includes(index)
  if (key === 'snow') return [0, 2, 5, 6].includes(index)
  if (key === 'fog') return ![1, 3].includes(index)
  return true
}

const settings: Partial<Weather>[] = [
  { rain: 65, fog: 13, particles: 52 },
  { temperature: 57, particles: 38 },
  { rain: 33, fog: 32, particles: 25 },
  { particles: 65, temperature: 45 },
  { fog: 12, particles: 48 },
  { snow: 61, fog: 16, particles: 26 },
  { fog: 9, particles: 42 },
  { fog: 20, particles: 36 },
]

export function defaults(index: number): Weather {
  return {
    rain: 0,
    snow: 0,
    fog: 0,
    brightness: 50,
    particles: 40,
    temperature: 50,
    grain: 15,
    speed: 50,
    vignette: 14,
    ...settings[index],
  }
}

type Props = { index: number; weather: Weather; reduced: boolean; lowPower: boolean }
type Backdrop = { index: number; src: string; aspect: number }
type Frame = { x: number; y: number; w: number; h: number; clip: Path2D | null }

const fallback = ['#433969', '#935429', '#214539', '#332865', '#154f67', '#536f90', '#844352', '#ad684e']
const anchors = [0.77, 0.65, 0.628, 0.61, 0.46, 0.5, 0.56, 0.775]

// Points are in source artwork coordinates, normalized to the full uncropped image.
// Project them through the same cover transform as the photograph on every resize.
const windows: Record<number, number[][]> = {
  0: [
    [0.216, 0, 0.386, 0, 0.386, 0.733, 0.216, 0.747],
    [
      0.4, 0, 0.689, 0, 0.689, 0.58, 0.652, 0.635, 0.594, 0.62, 0.55, 0.665, 0.467, 0.68, 0.437, 0.713, 0.434,
      0.731, 0.4, 0.733,
    ],
    [
      0.7, 0, 0.88, 0, 0.84, 0.142, 0.892, 0.34, 0.88, 0.48, 0.842, 0.42, 0.807, 0.465, 0.791, 0.554, 0.748,
      0.576, 0.7, 0.572,
    ],
  ],
  3: [
    [
      0.16, 0.65, 0.136, 0.575, 0.145, 0.46, 0.178, 0.31, 0.238, 0.22, 0.3, 0.175, 0.78, 0.03, 0.923, 0.014,
      1, 0.078, 1, 0.421, 0.89, 0.33, 0.77, 0.285, 0.68, 0.274, 0.56, 0.29, 0.44, 0.33, 0.35, 0.391, 0.243,
      0.518,
    ],
  ],
  4: [
    [0.278, 0.035, 0.785, 0.12, 0.785, 0.587, 0.62, 0.657, 0.612, 0.723, 0.278, 0.769],
    [0.232, 0.097, 0.25, 0.125, 0.25, 0.68, 0.232, 0.66],
  ],
  5: [
    [0.14, 0.264, 0.226, 0.157, 0.226, 0.271],
    [0.239, 0.136, 0.345, 0, 0.393, 0, 0.393, 0.278, 0.239, 0.272],
    [0.415, 0, 0.471, 0, 0.563, 0.155, 0.563, 0.29, 0.415, 0.283],
    [0.581, 0.175, 0.65, 0.295, 0.581, 0.294],
    [0.131, 0.306, 0.223, 0.309, 0.22, 0.659, 0.188, 0.652, 0.16, 0.574, 0.155, 0.405, 0.131, 0.4],
    [0.238, 0.31, 0.393, 0.317, 0.393, 0.532, 0.268, 0.535, 0.255, 0.682, 0.238, 0.684],
    [0.415, 0.317, 0.565, 0.322, 0.565, 0.621, 0.517, 0.617, 0.5, 0.546, 0.414, 0.604],
    [0.581, 0.324, 0.666, 0.33, 0.666, 0.527, 0.605, 0.532, 0.581, 0.616],
    [0.72, 0.334, 0.743, 0.33, 0.764, 0.428, 0.764, 0.554, 0.732, 0.611, 0.72, 0.529],
  ],
  7: [
    [
      0.34, 0.459, 0.352, 0.332, 0.373, 0.235, 0.416, 0.124, 0.48, 0.026, 0.556, 0, 0.727, 0, 0.799, 0.056,
      0.849, 0.143, 0.885, 0.258, 0.908, 0.39, 0.902, 0.529, 0.863, 0.679, 0.39, 0.665, 0.364, 0.538,
    ],
  ],
}

function project({ index, aspect }: Backdrop, width: number, height: number): Frame {
  const w = Math.max(width, height * aspect)
  const h = w / aspect
  const x = (width - w) * anchors[index]
  const y = (height - h) * 0.5
  const panes = windows[index]
  let clip: Path2D | null = null
  if (panes && typeof Path2D !== 'undefined') {
    clip = new Path2D()
    for (const points of panes) {
      clip.moveTo(x + points[0] * w, y + points[1] * h)
      for (let i = 2; i < points.length; i += 2) {
        clip.lineTo(x + points[i] * w, y + points[i + 1] * h)
      }
      clip.closePath()
    }
  }
  return { w, h, x, y, clip }
}

// Stable seeds keep slider changes from scrambling an entire particle field.
function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
const random = randomSource(47)
const dots = Array.from({ length: 1800 }, () => ({
  u: random(),
  v: random(),
  depth: random(),
  phase: random() * 2 * Math.PI,
  rate: random(),
}))
const { sin, cos, PI } = Math
const wrap = (v: number) => v - Math.floor(v)
// Keep drops in depth order so a storm only needs eight stroke operations.
// Retaining the original index makes increasing intensity additive.
const rainBands = Array.from({ length: 8 }, () => [] as number[])
dots.forEach((dot, index) => rainBands[Math.floor(dot.depth * rainBands.length)].push(index))

function texture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const tile = document.createElement('canvas')
  tile.width = w
  tile.height = h
  const c = tile.getContext('2d')
  if (c) paint(c)
  return tile
}

function glow(color: string) {
  return texture(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    g.addColorStop(0, color)
    g.addColorStop(0.18, color + '96')
    g.addColorStop(0.56, color + '25')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
}

// A small periodic turbulence field. Only the offset of the baked texture
// changes at runtime, keeping the cost of fog independent of its complexity.
function mist() {
  return texture(256, 128, (c) => {
    const rgba = c.createImageData(256, 128)
    const noise = randomSource(735)
    const phases = Array.from({ length: 9 }, () => noise() * 2 * PI)
    for (let y = 0; y < 128; y++) {
      const v = y / 128
      for (let x = 0; x < 256; x++) {
        const u = (2 * PI * x) / 256
        let n = 0.46
        for (let i = 0; i < phases.length; i++) {
          n += (sin(u * (i + 1) + 4 * cos(v * (6 + i * 4) + phases[i]) + phases[i]) * 0.145) / (i + 1)
        }
        rgba.data.set([191, 204, 231, 238 * n * sin(PI * v) ** 2], (y * 256 + x) * 4)
      }
    }
    c.putImageData(rgba, 0, 0)
  })
}

function makeTextures() {
  const grain = texture(156, 156, (c) => {
    const data = c.createImageData(156, 156)
    for (let i = 0; i < data.data.length; i += 4) {
      const n = random() * 255
      data.data.set([n, n, n, 255], i)
    }
    c.putImageData(data, 0, 0)
  })
  return {
    warm: glow('#ff9d39'),
    pink: glow('#ff3c94'),
    blue: glow('#99d9ff'),
    white: glow('#ffffff'),
    fog: mist(),
    grain: grain.toDataURL(),
  }
}

let textures: ReturnType<typeof makeTextures> | undefined
type Sprite = HTMLCanvasElement

function renderWeather(c: CanvasRenderingContext2D, scene: number) {
  const { warm, pink, blue, white, fog } = (textures ??= makeTextures())
  const leaf =
    scene === 6 && typeof Path2D !== 'undefined'
      ? new Path2D(
          'M0 1 L-.08 .59 L-.67 .65 L-.56 .42 L-1 .08 L-.51 .12 L-.68 -.45 L-.23 -.21 L0 -1 L.23 -.21 L.68 -.45 L.51 .12 L1 .08 L.56 .42 L.67 .65 L.08 .59 Z',
        )
      : null

  function light(sprite: Sprite, x: number, y: number, size: number, opacity: number, h = size) {
    c.globalAlpha = Math.max(0, Math.min(1, opacity))
    c.drawImage(sprite, x - size / 2, y - h / 2, size, h)
  }

  function rain(w: number, h: number, t: number, intensity: number, area: number) {
    c.lineCap = 'round'
    c.strokeStyle = '#d5e7ff'
    const count = Math.min(1800, 1060 * intensity * area)
    const slant = 0.078 + sin(t * 0.65) * 0.018
    for (let band = 0; band < rainBands.length; band++) {
      const weight = ((band + 0.5) / rainBands.length) ** 2
      c.lineWidth = 0.42 + 0.82 * weight
      c.globalAlpha = (0.06 + weight * 0.14) * (0.6 + intensity * 0.55)
      c.beginPath()
      for (const i of rainBands[band]) {
        if (i >= count) break
        const { u, v, depth, rate } = dots[i]
        const z = depth * depth
        const distance = t * (380 + z * 670 + rate * 180)
        const x = wrap(u - (distance * 0.078) / w) * w
        const y = wrap(v + distance / (h + 70)) * (h + 70) - 60
        const len = 7 + z * 25 + rate * 9
        c.moveTo(x, y)
        c.lineTo(x - len * slant, y + len)
      }
      c.stroke()
    }
    // Closer beads accumulate on the glass, slipping down in uneven bursts.
    if (scene !== 0) return
    for (let i = 0; i < 90 * intensity * area; i++) {
      const { u, v, depth, phase, rate } = dots[400 + i]
      const step = t * (0.7 + rate * 1.4) + phase
      const x = w * u + 1.1 * sin(step * 0.58)
      const y = wrap(v + (step - sin(step)) * (0.008 + 0.019 * depth)) * (h + 46)
      c.globalAlpha = 0.15 + depth * 0.23
      c.fillStyle = '#0a0d21'
      c.beginPath()
      c.ellipse(x, y, 0.9 + depth, 2 + 1.75 * depth, 0, 0, 2 * PI)
      c.fill()
      c.fillStyle = '#daedff'
      c.fillRect(x - 0.6, y + 1.45, 1 + depth, 1)
      c.globalAlpha = 0.08
      c.fillRect(x, y - 38 * rate, 0.9, 35 * rate)
    }
  }

  function snow(w: number, h: number, t: number, intensity: number, area: number) {
    c.fillStyle = '#e6f4ff'
    const count = Math.min(1100, 675 * intensity * area)
    for (let i = 0; i < count; i++) {
      const { u, v, depth, phase, rate } = dots[500 + i]
      const z = depth ** 2
      const x = wrap(u + (t * (11 + z * 14) + 14 * sin(phase + t * rate)) / w) * w
      const y = wrap(v + (t * (24 + z * 66 + rate * 14)) / h) * h
      if (z > 0.85) {
        light(white, x, y, 12 + 6 * rate, 0.66)
      } else {
        c.globalAlpha = 0.26 + z * 0.57
        c.beginPath()
        c.arc(x, y, 0.58 + z * 1.9, 0, PI * 2)
        c.fill()
      }
    }
  }

  function particles(w: number, h: number, time: number, density: number, area: number) {
    const stars = scene === 3
    const leaves = scene === 6
    const count = density * area * (stars ? 350 : leaves ? 68 : 155)
    const tint = scene === 0 || scene === 4 ? blue : stars || scene === 5 ? white : warm
    for (let i = 0; i < count; i++) {
      const { u, v, depth, phase, rate } = dots[1100 + i]
      const t = time * (0.45 + rate)
      const shimmer = 0.5 + 0.5 * sin(phase + t * 1.75)
      if (leaf) {
        const x = wrap(u + (t * 23 + sin(t + phase) * 18) / w) * w
        const y = wrap(v + (t * 29 + cos(t * 1.6 + phase) * 8) / h) * h
        const size = 3.5 + depth * 5.5
        c.save()
        c.globalAlpha = 0.4 + 0.44 * depth
        c.fillStyle = i % 2 ? '#ef883a' : '#b83221'
        c.translate(x, y)
        c.rotate(phase + 2 * sin(t * 1.4))
        c.scale(size * (0.2 + 0.8 * shimmer), size)
        c.fill(leaf)
        c.restore()
      } else {
        const x = stars ? u * w : wrap(u + (t * 6 + 11 * sin(t + phase)) / w) * w
        const y = stars ? v * h : wrap(v - (t * (3 + 8 * depth) + 8 * cos(phase + t)) / h) * h
        const size = stars ? 3 + depth * 7 : 4 + depth * 9
        light(tint, x, y, size, (0.13 + 0.64 * shimmer ** 2) * (0.28 + depth * 0.7))
      }
    }
  }

  function water(
    frame: Frame,
    t: number,
    left: number,
    top: number,
    width: number,
    height: number,
    sprite: Sprite,
  ) {
    for (let i = 0; i < 54; i++) {
      const { u, v, phase, rate } = dots[i]
      const wave = sin(t * (2 + 1.5 * rate) + phase)
      light(
        sprite,
        frame.x + frame.w * (left + width * u + 0.005 * wave),
        frame.y + frame.h * (top + v * height + 0.004 * wave),
        (0.006 + 0.017 * rate) * frame.w,
        0.36 * Math.max(0, wave),
        0.003 * frame.h,
      )
    }
  }

  function steam(frame: Frame, t: number, u: number, v: number) {
    for (let i = 0; i < 28; i++) {
      const progress = wrap(i / 28 + t * 0.26)
      const curl = sin(t * 0.92 + progress * 8) + 0.72 * sin(progress * 16 - t * 2.15)
      light(
        white,
        frame.x + frame.w * (u + curl * (0.0025 + 0.005 * progress)),
        frame.y + frame.h * (v - progress * 0.125),
        frame.w * (0.008 + 0.023 * progress),
        0.059 * sin(PI * progress) * (1 - progress),
      )
    }
  }

  function sparks(frame: Frame, t: number, u: number, v: number, amount: number) {
    for (let i = 0; i < amount * 0.27; i++) {
      const { phase, rate, depth } = dots[i]
      const progress = wrap(phase + t * (0.55 + rate * 0.45))
      light(
        warm,
        frame.x + frame.w * (u + 0.006 * sin(phase + t * 5) + (depth - 0.5) * 0.052),
        frame.y + frame.h * (v - progress * 0.15),
        3.7,
        0.95 * sin(PI * progress),
        6.5,
      )
    }
  }

  // A meteor crosses the observatory window every so often. The trail is
  // clipped to sky so it disappears behind the planet's limb.
  function meteor(frame: Frame, t: number) {
    const progress = (t + 11) % 18
    if (progress > 1) return
    const x = frame.x + frame.w * (0.75 - 0.35 * progress)
    const y = frame.y + frame.h * (0.08 + 0.22 * progress)
    const trailX = x + 0.082 * frame.w
    const trailY = y - 0.051 * frame.h
    const fade = sin(progress * PI)
    const line = c.createLinearGradient(x, y, trailX, trailY)
    line.addColorStop(0, '#dbeeff')
    line.addColorStop(1, '#9ecbff00')
    c.strokeStyle = line
    c.lineWidth = 1.25
    c.globalAlpha = fade * 0.76
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(trailX, trailY)
    c.stroke()
    light(blue, x, y, 14, fade)
  }

  function lights(frame: Frame, t: number) {
    const { x, y, w, h } = frame
    const pulse = 0.5 + 0.24 * sin(t * 6) + 0.14 * cos(13.9 * t) + 0.12 * sin(23 * t)
    if (scene === 0) {
      const beacon = Math.max(0, sin(t * 2.5)) ** 6
      light(pink, x + 0.762 * w, y + 0.071 * h, w * 0.033, 0.1 + 0.85 * beacon)
      light(warm, x + 0.86 * w, y + 0.807 * h, w * 0.128, 0.12 + 0.2 * pulse)
      light(warm, x + 0.826 * w, y + 0.85 * h, w * 0.087, 0.28 - 0.16 * pulse)
      light(blue, x + 0.38 * w, y + 0.812 * h, w * 0.043, 0.135 + 0.11 * sin(t), h * 0.235)
      light(pink, x + 0.55 * w, y + 0.45 * h, w * 0.092, 0.105 + 0.07 * sin(1.65 * t))
    } else if (scene === 1) {
      light(warm, x + 0.932 * w, y + 0.52 * h, 0.244 * w, 0.11 + pulse * 0.34, (0.33 + pulse * 0.07) * h)
      light(warm, x + 0.658 * w, y + 0.45 * h, 0.087 * w, 0.17 + 0.29 * pulse)
      light(warm, x + 0.632 * w, y + 0.479 * h, 0.093 * w, 0.39 - 0.19 * pulse)
      light(warm, x + 0.609 * w, y + 0.555 * h, 0.09 * w, 0.17 + 0.29 * pulse)
    } else if (scene === 2) {
      light(warm, x + 0.686 * w, y + 0.53 * h, 0.103 * w, 0.09 + pulse * 0.16)
      light(warm, x + 0.794 * w, y + 0.659 * h, 0.064 * w, 0.23 - 0.18 * pulse)
      water(frame, t, 0.352, 0.807, 0.234, 0.053, blue)
      water(frame, t, 0.55, 0.839, 0.24, 0.059, warm)
    } else if (scene === 3) {
      light(warm, x + 0.602 * w, y + 0.28 * h, 0.2 * w, 0.17 + 0.11 * sin(t * 0.52))
      light(white, x + 0.602 * w, y + 0.28 * h, 0.25 * w, 0.17 + 0.09 * sin(t * 0.65), 0.015 * h)
    } else if (scene === 4) {
      light(warm, x + 0.181 * w, y + 0.768 * h, 0.136 * w, 0.13 + 0.23 * pulse)
      light(warm, x + 0.942 * w, y + 0.736 * h, 0.105 * w, 0.34 - 0.22 * pulse)
      water(frame, t, 0.415, 0.461, 0.088, 0.182, white)
      water(frame, t, 0.293, 0.541, 0.327, 0.063, blue)
    } else if (scene === 5) {
      light(warm, x + 0.898 * w, y + 0.58 * h, 0.23 * w, 0.09 + 0.32 * pulse, (0.3 + pulse * 0.08) * h)
      light(warm, x + 0.513 * w, y + 0.735 * h, 0.105 * w, 0.1 + 0.22 * pulse)
    } else if (scene === 6) {
      light(warm, x + 0.123 * w, y + 0.611 * h, 0.143 * w, 0.09 + 0.12 * pulse)
      light(warm, x + 0.722 * w, y + 0.393 * h, 0.084 * w, 0.18 - 0.11 * pulse)
      water(frame, t, 0.536, 0.719, 0.078, 0.072, warm)
      water(frame, t, 0.345, 0.811, 0.35, 0.079, white)
      water(frame, t, 0.761, 0.9, 0.161, 0.095, warm)
    } else if (scene === 7) {
      light(warm, x + 0.632 * w, y + 0.46 * h, 0.374 * w, 0.16 + 0.115 * sin(t * 0.54))
      light(white, x + 0.632 * w, y + 0.46 * h, 0.23 * w, 0.136 + 0.094 * sin(t * 0.7), 0.01 * h)
      light(warm, x + 0.079 * w, y + 0.7 * h, 0.133 * w, 0.1 + 0.19 * pulse)
      light(warm, x + 0.911 * w, y + 0.718 * h, 0.103 * w, 0.22 - 0.16 * pulse)
    }
  }

  return (frame: Frame, w: number, h: number, t: number, weather: Weather, lowPower: boolean) => {
    c.clearRect(0, 0, w, h)
    const area = Math.min(1.65, Math.max(0.5, (w * h) / 1220000)) * (lowPower ? 0.56 : 1)
    c.save()
    if (frame.clip) c.clip(frame.clip)
    if (weather.fog && relevant(scene, 'fog')) {
      const offset = wrap(t * 0.009) * w
      const y = h * (0.14 + sin(t * 0.11) * 0.025)
      c.globalAlpha = weather.fog / 100
      c.drawImage(fog, offset - w, y, w + 1, h * 0.74)
      c.drawImage(fog, offset, y, w, h * 0.74)
    }
    if (weather.rain && relevant(scene, 'rain')) rain(w, h, t, weather.rain / 100, area)
    if (weather.snow && relevant(scene, 'snow')) snow(w, h, t, weather.snow / 100, area)
    if (weather.particles) {
      particles(w, h, t, weather.particles / 100, area)
      if (scene === 3) meteor(frame, t)
    }
    c.restore()
    lights(frame, t)
    if (!lowPower && scene === 0) steam(frame, t, 0.758, 0.767)
    if (!lowPower && scene === 5) steam(frame, t, 0.582, 0.706)
    if (scene === 1) sparks(frame, t, 0.939, 0.532, weather.particles)
    if (scene === 5) sparks(frame, t, 0.897, 0.605, weather.particles)
  }
}

type Update = (weather: Weather, reduced: boolean, lowPower: boolean) => void

function Layer({
  image,
  weather,
  reduced,
  lowPower,
}: Omit<Props, 'index' | 'weather'> & {
  image: Backdrop
  weather?: Weather
}) {
  const layer = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const grain = useRef<HTMLDivElement>(null)
  const update = useRef<Update | null>(null)

  useLayoutEffect(() => {
    const host = layer.current!
    const surface = canvas.current!
    const c = surface.getContext('2d')
    const draw = c && renderWeather(c, image.index)
    if (grain.current && textures) grain.current.style.backgroundImage = 'url(' + textures.grain + ')'
    let current = defaults(image.index)
    let economy = false,
      still = false,
      visible = true
    let width = 0,
      height = 0,
      tick = 0,
      last = 0,
      time = 0
    let px = 0,
      py = 0,
      tx = 0,
      ty = 0
    let frame: Frame

    function animate(now: number) {
      tick = 0
      if (!draw || !width || !height || !visible || document.hidden) return
      if (!still) tick = requestAnimationFrame(animate)
      const dt = last ? now - last : 0
      if (!still && last && dt < (economy ? 47 : 15)) return
      last = now
      const seconds = Math.min(dt, 90) / 1000
      time += (seconds * current.speed) / 50
      if (!still && !economy && Math.abs(px - tx) + Math.abs(py - ty) > 0.04) {
        const ease = 1 - Math.exp(-4.2 * seconds)
        px += (tx - px) * ease
        py += (ty - py) * ease
        host.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)'
      }
      draw(frame, width, height, time, current, economy)
    }

    function invalidate() {
      if (tick) cancelAnimationFrame(tick)
      tick = 0
      last = 0
      if (draw && visible && !document.hidden) tick = requestAnimationFrame(animate)
    }

    function resize() {
      width = host.clientWidth
      height = host.clientHeight
      if (width && height && c) {
        const scale = Math.min(
          window.devicePixelRatio || 1,
          economy ? 0.75 : 1.5,
          Math.sqrt((economy ? 620000 : 1650000) / (width * height)),
        )
        surface.width = Math.round(width * scale)
        surface.height = Math.round(height * scale)
        c.setTransform(scale, 0, 0, scale, 0, 0)
        frame = project(image, width, height)
      }
      invalidate()
    }

    function pointer(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || !visible || still || economy) return
      tx = (0.5 - e.clientX / window.innerWidth) * 13
      ty = (0.5 - e.clientY / window.innerHeight) * 10
    }

    update.current = (next, reducedMotion, savePower) => {
      const rescale = !width || economy !== savePower
      economy = savePower
      still = reducedMotion || next.speed === 0
      current = next
      const temp = next.temperature - 50
      host.style.setProperty('--nt-vignette', String(next.vignette / 100))
      host.style.setProperty('--nt-light', String(0.28 + next.brightness * 0.0144))
      host.style.setProperty('--nt-grain', String(next.grain * 0.004))
      host.style.setProperty(
        '--nt-color',
        'rgba(' + (temp > 0 ? '255,133,38,' : '44,136,255,') + Math.abs(temp) / 60 + ')',
      )
      if (still || economy) {
        tx = ty = px = py = 0
        host.style.transform = ''
      }
      if (rescale) resize()
      else if (still || !tick) invalidate()
    }

    const sizing = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    sizing?.observe(host)
    if (!sizing) window.addEventListener('resize', resize)
    const visibility =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
            invalidate()
          })
        : null
    visibility?.observe(host)
    document.addEventListener('visibilitychange', invalidate)
    window.addEventListener('pointermove', pointer, { passive: true })
    return () => {
      update.current = null
      sizing?.disconnect()
      visibility?.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', invalidate)
      window.removeEventListener('pointermove', pointer)
      cancelAnimationFrame(tick)
    }
  }, [image])

  // Keep the outgoing scene's own settings intact underneath its successor.
  useLayoutEffect(() => {
    if (weather) update.current?.(weather, reduced, lowPower)
  }, [weather, reduced, lowPower, image])

  const backup = 'radial-gradient(ellipse at 66% 42%, ' + fallback[image.index] + ', #090e1b 78%)'
  return (
    <div className="nt-scene__layer" ref={layer}>
      <div
        className="nt-scene__art"
        style={{
          backgroundImage: image.src ? 'url(' + image.src + '), ' + backup : backup,
          backgroundPosition: anchors[image.index] * 100 + '% center',
        }}
      />
      <div className="nt-scene__tint" />
      <div className="nt-scene__grain" ref={grain} />
      <div className="nt-scene__vignette" />
      {/* Keep static color blends below the moving canvas for cheaper compositing. */}
      <canvas ref={canvas} className="nt-scene__weather" />
    </div>
  )
}

export function Scene({ index, weather, reduced, lowPower }: Props) {
  const [images, setImages] = useState<Backdrop[]>([])

  useEffect(() => {
    let active = true
    const image = new Image()
    const src = asset('./scenes/' + index + '.webp')
    function show(loaded: boolean) {
      if (!active) return
      const next = {
        index,
        src: loaded ? src : '',
        aspect: loaded ? image.naturalWidth / image.naturalHeight : 16 / 9,
      }
      setImages((previous) => [...previous.filter((p) => p.index !== index).slice(-2), next])
    }
    image.onload = async () => {
      try {
        await image.decode()
      } catch {
        /* Some browsers decode on first paint. */
      }
      show(image.naturalWidth > 0)
    }
    image.onerror = () => show(false)
    image.src = src
    return () => {
      active = false
      image.onload = image.onerror = null
    }
  }, [index])

  useEffect(() => {
    if (images.length < 2) return
    const id = window.setTimeout(() => setImages((list) => list.slice(-1)), reduced ? 0 : 1030)
    return () => window.clearTimeout(id)
  }, [images, reduced])

  return (
    <div className="nt-scene" aria-hidden="true" data-reduced={reduced || undefined}>
      {images.map((image) => (
        <Layer
          key={image.index}
          image={image}
          weather={index === image.index ? weather : undefined}
          reduced={reduced}
          lowPower={lowPower}
        />
      ))}
    </div>
  )
}
