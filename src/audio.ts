// All textures are synthesized locally. The audio clock owns loops, filters and
// modulation, so audio continues seamlessly when a browser throttles JS timers.
const tau = 2 * Math.PI
const random = (a: number, b: number) => a + (b - a) * Math.random()
const unit = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0)

type Texture = 'air' | 'drips' | 'thunder' | 'embers' | 'calls' | 'stream' | 'cafe' | 'keys'

// Generate short batches on first use, leaving time for input and painting.
// The noise bed starts immediately while the finer details are computed.
function* render(ctx: BaseAudioContext, kind: Texture): Generator<void, AudioBuffer> {
  const seconds = {
    air: 4.9,
    drips: 9.7,
    thunder: 32.7,
    embers: 11.3,
    calls: 21.9,
    stream: 7.9,
    cafe: 14.5,
    keys: 40,
  }[kind]
  const rate = kind === 'air' ? 44100 : kind === 'thunder' || kind === 'keys' ? 12000 : 22050
  const buffer = ctx.createBuffer(kind === 'air' ? 2 : 1, Math.round(seconds * rate), rate)
  const data = buffer.getChannelData(0)

  // Wrap tails across the boundary rather than abruptly cutting them off.
  function event(at: number, duration: number, sample: (time: number, fraction: number) => number) {
    const offset = Math.round(at * rate)
    const length = Math.floor(duration * rate)
    for (let i = 0; i < length; i++) data[(offset + i) % data.length] += sample(i / rate, i / length)
  }

  if (kind === 'air') {
    for (let c = 0; c < 2; c++) {
      const samples = buffer.getChannelData(c)
      for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1)
    }
  } else if (kind === 'drips' || kind === 'stream') {
    const river = kind === 'stream'
    for (let i = 0; i < (river ? 2850 : 1300); i++) {
      const pitch = tau * random(river ? 310 : 650, river ? 1850 : 3800)
      const volume = Math.random() ** 2 * (river ? 0.17 : 0.205)
      event(random(0, seconds), random(0.015, river ? 0.095 : 0.05), (t, x) => {
        const tone = Math.sin(pitch * t * (1 + x * (river ? 0.66 : -0.08)))
        return volume * (tone + (river ? 0.62 : 1.28) * random(-1, 1)) * Math.exp(-6 * x)
      })
      if (i % 12 === 0) yield
    }
  } else if (kind === 'thunder') {
    for (const start of [1, 15.1, 23.6]) {
      // Staggered low frequency bursts model reflections of a distant strike.
      for (let i = 0; i < 7; i++) {
        const amplitude = 0.76 / (1 + i * 0.33)
        const cutoff = random(0.025, 0.075)
        let rumble = 0,
          body = 0
        event(start + random(0.08, 0.62) * i, random(3.5, 8), (t, x) => {
          rumble += cutoff * (random(-1, 1) - rumble)
          body += cutoff * (rumble - body)
          return 10 * amplitude * (body + 0.23 * rumble) * Math.min(1, t * 9) * Math.exp(-6 * x)
        })
        yield
      }
    }
  } else if (kind === 'embers') {
    for (let i = 0; i < 275; i++) {
      const volume = 0.65 * Math.random() ** 4
      let low = 0
      event(random(0, seconds), random(0.006, 0.105), (_, x) => {
        low += 0.54 * (random(-1, 1) - low)
        return low * volume * Math.exp(-8 * x)
      })
      if (i % 12 === 0) yield
    }
  } else if (kind === 'calls') {
    for (let at = 0.5; at < seconds; at += random(2.5, 5.2)) {
      const root = random(1420, 2640)
      const notes = Math.floor(random(2, 6))
      for (let i = 0; i < notes; i++) {
        let phase = 0
        const frequency = root * random(0.92, 1.16)
        const glide = random(-0.4, 0.21)
        event(at + i * 0.235, random(0.108, 0.229), (t, x) => {
          phase += ((tau * frequency) / rate) * (1 + x * glide + 0.08 * Math.sin(t * 65))
          return (0.6 * Math.sin(phase) + 0.046 * Math.sin(phase * 2)) * Math.sin(Math.PI * x) ** 2
        })
      }
      yield
    }
  } else if (kind === 'cafe') {
    // Two formant resonances turn irregular pulses into indistinct vowels.
    // Vary phrase length, pauses and pitch contours independently per table.
    const vowels = [
      [610, 1390],
      [355, 2100],
      [495, 1850],
      [380, 840],
      [720, 1130],
      [450, 1060],
    ]
    for (let i = 0; i < 42; i++) {
      let start = random(0, seconds)
      const voice = random(98, 218),
        count = Math.floor(random(4, 12))
      const size = voice / 540 + 0.72,
        loudness = random(0.028, 0.102)
      const upward = Math.random() < 0.27
      for (let j = 0; j < count; j++) {
        const [first, second] = vowels[Math.floor(Math.random() * vowels.length)]
        const a = 1.96 * Math.cos((tau * first * size) / rate),
          b = 1.92 * Math.cos((tau * second * size) / rate)
        const pitch = voice * random(0.86, 1.14) * (1 + ((upward ? 0.19 : -0.21) * j) / count)
        const intensity = loudness * random(0.35, 1.3)
        const length = random(0.095, 0.255)
        let p = 0,
          low = 0,
          prevLow = 0,
          high = 0,
          prevHigh = 0
        event(start, length, (_, x) => {
          p += (pitch * (1.08 - 0.16 * x)) / rate
          const hit = p >= 1 ? 1 : 0
          if (hit) p--
          const buzz = hit - pitch / rate + random(-0.025, 0.025)
          const y = buzz + a * low - 0.9604 * prevLow
          const z = buzz + b * high - 0.9216 * prevHigh
          prevLow = low
          low = y
          prevHigh = high
          high = z
          const tail = Math.max(0, x - 0.68)
          return intensity * Math.sin(Math.PI * x) * (0.195 * y + 0.16 * z + random(-1, 1) * tail * 0.35)
        })
        start += length * random(0.78, 1.16)
        if (Math.random() < 0.1) start += random(0.06, 0.31)
        if (j % 3 === 0) yield
      }
    }
    for (const at of [1.5, 1.72, 6.2, 10.7, 10.81]) {
      const pitch = tau * random(1210, 2450)
      event(
        at,
        0.32,
        (t, x) => 0.16 * (Math.sin(pitch * t) + 0.54 * Math.sin(1.51 * pitch * t)) * Math.exp(-12 * x),
      )
    }
  } else {
    // A sparse pentatonic line over the slowly shifting chord bed.
    const melody = [
      [1, 554.37],
      [3, 493.88],
      [7, 329.63],
      [11.5, 440],
      [14, 659.26],
      [21, 739.99],
      [23, 659.26],
      [27.5, 493.88],
      [34, 329.63],
      [37, 440],
    ]
    for (const [at, pitch] of melody) {
      event(at, 7, (t, x) => {
        const phase = tau * pitch * t
        return (
          (0.36 * Math.sin(phase) + 0.28 * Math.sin(phase * 1.002) + 0.1 * Math.sin(phase * 2)) *
          Math.min(1, t * 7) *
          Math.exp(-6 * x)
        )
      })
      yield
    }
  }
  return buffer
}

async function synthesize(ctx: BaseAudioContext, kind: Texture): Promise<AudioBuffer> {
  const chunks = render(ctx, kind)
  let deadline = performance.now() + 6
  for (;;) {
    const next = chunks.next()
    if (next.done) return next.value
    if (performance.now() > deadline) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      deadline = performance.now() + 6
    }
  }
}

// Each channel owns one gain bus and all its sources. Re-enabling a channel
// during its release changes the envelope on that bus instead of starting a copy.
function makeChannel(
  ctx: AudioContext,
  output: AudioNode,
  index: number,
  cache: Map<Texture, Promise<AudioBuffer>>,
) {
  const bus = ctx.createGain()
  bus.gain.value = 0
  bus.connect(output)
  const sources: AudioScheduledSourceNode[] = []
  let stopped = false
  function oscillate(target: AudioParam | AudioNode, hz: number, amount: number) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.frequency.value = hz
    gain.gain.value = amount
    osc.connect(gain)
    if (target instanceof AudioParam) gain.connect(target)
    else gain.connect(target)
    sources.push(osc)
    osc.start()
  }

  function layer(key: Texture, volume: number, pan = 0, speed = 1, offset = 0) {
    let pending = cache.get(key)
    if (!pending) {
      pending = synthesize(ctx, key)
      cache.set(key, pending)
    }
    const source = ctx.createBufferSource()
    source.loop = true
    source.playbackRate.value = speed
    const attack = ctx.createGain()
    attack.gain.value = 0
    source.connect(attack)
    const amp = ctx.createGain()
    amp.gain.value = volume
    if (pan && ctx.createStereoPanner) {
      const position = ctx.createStereoPanner()
      position.pan.value = pan
      amp.connect(position).connect(bus)
    } else amp.connect(bus)
    pending
      .then((buffer) => {
        if (stopped) return
        source.buffer = buffer
        source.start(0, key === 'air' ? random(0, buffer.duration) : offset)
        attack.gain.setTargetAtTime(1, ctx.currentTime, 0.055)
        sources.push(source)
      })
      .catch(() => {
        // Under memory pressure the remaining layers can continue independently.
        cache.delete(key)
        source.disconnect()
      })
    let endpoint: AudioNode = attack
    function filter(type: BiquadFilterType, frequency: number, q = 0) {
      const node = ctx.createBiquadFilter()
      node.type = type
      node.frequency.value = frequency
      node.Q.value = q
      endpoint = endpoint.connect(node)
      return node.frequency
    }
    function swell(hz: number, depth: number) {
      oscillate(amp.gain, hz, depth * volume)
    }
    function integrate() {
      const a = Math.exp((-tau * 32) / ctx.sampleRate)
      endpoint = endpoint.connect(ctx.createIIRFilter([1 - a], [1, -a]))
    }
    return { filter, swell, integrate, finish: () => endpoint.connect(amp) }
  }

  function air(volume: number, frequency: number, highpass = 35, rate = 0.98) {
    const sound = layer('air', volume, 0, rate)
    sound.filter('highpass', highpass)
    const cutoff = sound.filter('lowpass', frequency, -3)
    sound.finish()
    return { cutoff, swell: sound.swell }
  }

  switch (index) {
    case 0: // Gentle rain
      air(0.26, 3400, 100).swell(0.081, 0.11)
      layer('drips', 0.41, -0.54).finish()
      layer('drips', 0.39, 0.54, 0.89, 2.2).finish()
      break
    case 1: // Heavy rain
      air(0.28, 4300, 150).swell(0.075, 0.17)
      air(0.74, 430, 40, 0.87).swell(0.11, 0.24)
      layer('drips', 0.59, -0.35, 0.71, 1.4).finish()
      layer('drips', 0.56, 0.35, 0.56, 4.6).finish()
      break
    case 2: {
      // Rolling thunder
      air(1, 85).swell(0.073, 0.37)
      const storm = layer('thunder', 0.45)
      storm.filter('highpass', 35)
      storm.finish()
      const echo = layer('thunder', 0.19, 0.38, 0.91, 31.76)
      echo.filter('highpass', 42)
      echo.finish()
      break
    }
    case 3: // Fireplace
      air(0.91, 235, 50).swell(0.28, 0.23)
      air(0.18, 1900, 400, 0.8).swell(0.45, 0.28)
      layer('embers', 0.74, -0.4).finish()
      layer('embers', 0.65, 0.4, 0.7, 5.1).finish()
      break
    case 4: {
      // Ocean waves
      air(0.99, 165).swell(0.093, 0.61)
      const surf = air(0.29, 1690, 220, 0.92)
      surf.swell(0.093, 0.73)
      surf.swell(0.13, 0.24)
      oscillate(surf.cutoff, 0.093, 1150)
      air(0.42, 630, 68, 0.88).swell(0.134, 0.64)
      break
    }
    case 5: {
      // Wind
      const breeze = air(1.32, 225)
      breeze.swell(0.067, 0.41)
      breeze.swell(0.17, 0.23)
      oscillate(breeze.cutoff, 0.067, 98)
      const whistle = layer('air', 0.51, -0.28, 0.79)
      oscillate(whistle.filter('bandpass', 485, 11), 0.053, 145)
      whistle.swell(0.14, 0.8)
      whistle.finish()
      break
    }
    case 6: // Forest birds
      air(0.24, 1090, 170).swell(0.16, 0.23)
      layer('calls', 0.22, -0.55).finish()
      layer('calls', 0.15, 0.58, 0.74, 7).finish()
      layer('calls', 0.045, 0.34, 1, 21.78).finish()
      break
    case 7: // Flowing river
      air(0.41, 2600, 130).swell(0.21, 0.12)
      layer('stream', 0.42, -0.54).finish()
      layer('stream', 0.39, 0.54, 0.76, 4.2).finish()
      break
    case 8: // Coffee shop
      air(0.18, 820, 60)
      air(0.036, 3200, 900, 0.91).swell(0.083, 0.91)
      layer('cafe', 0.55, -0.41).finish()
      layer('cafe', 0.52, 0.41, 0.92, 7.1).finish()
      break
    case 9: // White noise
      layer('air', 0.094).finish()
      break
    case 10: {
      // Brown noise, one-pole integrator with subsonic roll-off
      const brown = layer('air', 4.65)
      brown.filter('highpass', 32)
      brown.integrate()
      brown.finish()
      break
    }
    case 11: {
      // Atmospheric music
      const chord = [110, 164.81, 220, 246.94, 277.18, 329.63, 369.99]
      chord.forEach((note, i) => {
        const amp = ctx.createGain()
        amp.gain.value = 0.065 / (1 + i * 0.23)
        amp.connect(bus)
        oscillate(amp.gain, 0.016 + 0.0053 * i, amp.gain.value * 0.88)
        oscillate(amp, note, 1)
        oscillate(amp, note * 1.002, 0.41)
      })
      layer('keys', 0.143, -0.24).finish()
      layer('keys', 0.059, 0.45, 1, 39.36).finish()
      break
    }
  }

  let release: ReturnType<typeof setTimeout> | undefined
  function stop() {
    stopped = true
    clearTimeout(release)
    for (const source of sources) source.stop()
    bus.disconnect()
  }
  return {
    stop,
    set(level: number, onEnd: () => void) {
      bus.gain.setTargetAtTime(level, ctx.currentTime, 0.063)
      if (level > 0) {
        clearTimeout(release)
        release = undefined
      } else if (release === undefined) {
        release = setTimeout(() => {
          stop()
          onEnd()
        }, 840)
      }
    },
  }
}

class Soundscape {
  private context?: AudioContext
  private output?: GainNode
  private ambience?: GainNode
  private sleep?: GainNode
  private deadline: number | null = null
  private fadeSeconds = 30
  private buffers = new Map<Texture, Promise<AudioBuffer>>()
  private channels = new Map<number, ReturnType<typeof makeChannel>>()
  private mix = { playing: false, muted: false, master: 70, levels: [] as number[], fade: 1 }

  async unlock(): Promise<void> {
    if (!this.context || this.context.state === 'closed') {
      const Audio =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) throw new Error('This browser does not support Web Audio.')
      const ctx = new Audio()
      this.context = ctx
      this.output = ctx.createGain()
      this.output.gain.value = 0
      this.ambience = ctx.createGain()
      this.sleep = ctx.createGain()
      this.ambience.connect(this.sleep).connect(this.output)
      this.applySleep()
      // Anchor the fade to wall time again after a device interruption.
      ctx.onstatechange = () => {
        if (ctx.state === 'running' && this.deadline !== null) this.applySleep()
      }
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -8
      limiter.knee.value = 7
      limiter.ratio.value = 16
      limiter.attack.value = 0.002
      limiter.release.value = 0.28
      // Catch rare transients that pass through during compressor attack.
      // The curve is exactly linear below 0.7 and asymptotic to ±0.98.
      const safety = ctx.createWaveShaper()
      const curve = new Float32Array(2049)
      for (let i = 0; i < curve.length; i++) {
        const x = i / 1024 - 1
        curve[i] =
          Math.abs(x) <= 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((Math.abs(x) - 0.7) / 0.28))
      }
      safety.curve = curve
      this.output.connect(limiter).connect(safety).connect(ctx.destination)
    }
    if (this.context.state !== 'running') await this.context.resume()
    this.sync()
  }

  set(playing: boolean, muted: boolean, master: number, levels: number[], fade = 1): void {
    this.mix = { playing, muted, master, levels, fade }
    this.sync()
  }

  // end is a Date.now() timestamp in ms. The audio thread handles the final
  // fade, including when the page is hidden and JS callbacks run infrequently.
  scheduleSleep(end: number | null): void {
    if (end !== null && end !== this.deadline) {
      this.fadeSeconds = Math.max(0.1, Math.min(30, (end - Date.now()) / 1000))
    }
    this.deadline = end
    this.applySleep()
  }

  private applySleep() {
    const ctx = this.context,
      gain = this.sleep?.gain
    if (!ctx || !gain) return
    const now = ctx.currentTime,
      current = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(current, now)
    if (this.deadline === null) {
      // At expiry let the channels finish releasing before reopening the bus.
      const start = current === 0 ? now + 0.6 : now
      gain.setValueAtTime(current, start)
      gain.linearRampToValueAtTime(1, start + 0.2)
      return
    }
    const stop = now + (this.deadline - Date.now()) / 1000
    if (stop <= now + 0.1) {
      gain.linearRampToValueAtTime(0, now + 0.06)
      return
    }
    const start = Math.max(now + 0.06, stop - this.fadeSeconds)
    const target = unit((stop - start) / this.fadeSeconds)
    gain.linearRampToValueAtTime(target, Math.min(start, now + 0.2))
    gain.setValueAtTime(target, start)
    gain.linearRampToValueAtTime(0, stop)
  }

  private sync() {
    const ctx = this.context
    if (!ctx || !this.output || !this.ambience) return
    const { playing, muted, master, levels, fade } = this.mix
    const gain = muted ? 0 : unit(master / 100)
    this.output.gain.setTargetAtTime(gain, ctx.currentTime, 0.028)
    this.ambience.gain.setTargetAtTime(unit(fade), ctx.currentTime, 0.08)
    for (let i = 0; i < 12; i++) {
      const level = playing && gain && fade ? unit(levels[i] / 100) : 0
      let channel = this.channels.get(i)
      if (!channel && level) {
        channel = makeChannel(ctx, this.ambience, i, this.buffers)
        this.channels.set(i, channel)
      }
      channel?.set(level, () => this.channels.delete(i))
    }
  }

  chime(): void {
    const ctx = this.context
    if (!ctx || !this.output || this.mix.muted || this.mix.master <= 0) return
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    for (const [hz, offset] of [
      [523.25, 0],
      [659.26, 0.18],
      [783.99, 0.36],
    ]) {
      const start = ctx.currentTime + offset
      const tone = ctx.createOscillator(),
        amp = ctx.createGain()
      tone.frequency.value = hz
      amp.gain.setValueAtTime(0, start)
      amp.gain.linearRampToValueAtTime(0.128, start + 0.034)
      amp.gain.exponentialRampToValueAtTime(0.00001, start + 2.8)
      tone.connect(amp).connect(this.output)
      tone.start(start)
      tone.stop(start + 2.9)
    }
  }

  dispose(): void {
    for (const channel of this.channels.values()) channel.stop()
    this.channels.clear()
    this.buffers.clear()
    void this.context?.close().catch(() => {})
    this.context = this.output = this.ambience = this.sleep = undefined
    this.deadline = null
    this.mix.playing = false
  }
}

export const audio = new Soundscape()
