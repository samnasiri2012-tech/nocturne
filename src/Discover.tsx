import { useEffect, useState, type PointerEvent } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Play,
  ArrowRight,
  SlidersHorizontal,
  Timer,
  Shuffle,
} from 'lucide-react'
import { collections, thumbnail, worlds } from './worlds'
import { Favorite, IconButton } from './UI'

export type BrowseProps = {
  favorites: number[]
  like: (i: number) => void
  enter: (i: number) => void
  explore: () => void
  surprise: () => void
  playMix: (item: (typeof collections)[number]) => void
}
export function WorldGrid({
  indices,
  favorites,
  like,
  enter,
  compact = false,
}: Pick<BrowseProps, 'favorites' | 'like' | 'enter'> & { indices: number[]; compact?: boolean }) {
  return (
    <div className={'cards' + (compact ? ' compact' : '')}>
      {indices.map((i, pos) => {
        const { name, desc, icon: Symbol } = worlds[i]
        return (
          <article className="world" key={i} style={{ animationDelay: pos * 45 + 'ms' }}>
            <button onClick={() => enter(i)} className="cardMain" aria-label={'Enter ' + name}>
              <img loading="lazy" src={thumbnail(i)} alt="" />
              <span className="cardFooter">
                <b>
                  <Symbol size={18} />
                  {name}
                </b>
                {!compact && <span>{desc}</span>}
              </span>
              <span className="hoverPlay">
                <Play size={18} fill="currentColor" />
              </span>
            </button>
            <Favorite name={name} on={favorites.includes(i)} action={() => like(i)} />
          </article>
        )
      })}
    </div>
  )
}

export function Environments(props: BrowseProps) {
  const [filter, setFilter] = useState('All worlds')
  return (
    <div className="wrap page">
      <div className="eyebrow">The collection</div>
      <div className="sectionTitle">
        <h1>Environments</h1>
        <button className="soft" onClick={props.surprise}>
          <Shuffle size={17} />
          Surprise me
        </button>
      </div>
      <div className="pills">
        {['All worlds', 'Indoors', 'Nature', 'Beyond'].map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={f === filter}>
            {f}
          </button>
        ))}
      </div>
      <WorldGrid
        {...props}
        indices={worlds.map((_, i) => i).filter((i) => filter === 'All worlds' || filter === worlds[i].group)}
      />
    </div>
  )
}
function magnet(e: PointerEvent<HTMLButtonElement>) {
  if (e.pointerType !== 'mouse') return
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.transform =
    'translate(' +
    (e.clientX - r.left - r.width / 2) * 0.04 +
    'px,' +
    (e.clientY - r.top - r.height / 2) * 0.11 +
    'px)'
}
function visibleCount() {
  return window.innerWidth < 540 ? 3 : window.innerWidth < 900 ? 4 : 5
}

export function Hero({
  index,
  select,
  enter,
  explore,
  like,
  favorites,
}: { index: number; select: (i: number) => void } & Pick<
  BrowseProps,
  'enter' | 'like' | 'favorites' | 'explore'
>) {
  const [count, setCount] = useState(visibleCount)
  useEffect(() => {
    const resize = () => setCount(visibleCount())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const start = Math.max(0, Math.min(index - Math.floor(count / 2), worlds.length - count))
  const { icon: WeatherIcon, name } = worlds[index]
  return (
    <div className="landing">
      <div className="intro">
        <div className="eyebrow">Your personal escape</div>
        <h1>
          Find your <em>quiet.</em>
        </h1>
        <p>
          Build your perfect atmosphere. Tune out the noise
          <br className="wideBreak" /> and settle into a world of your own.
        </p>
        <div className="heroActions">
          <button
            className="solid"
            onClick={() => enter(index)}
            onPointerMove={magnet}
            onPointerLeave={(e) => e.currentTarget.style.removeProperty('transform')}
          >
            <Play size={18} fill="currentColor" strokeWidth={1.6} />
            Enter Experience
          </button>
          <button className="soft" onClick={explore}>
            <Compass size={21} strokeWidth={1.65} />
            Explore Worlds
          </button>
        </div>
      </div>
      <div className="selector">
        <div className="current">
          <span className="micro">Current environment</span>
          <div className="currentName">
            <span key={name} aria-live="polite">
              <WeatherIcon size={24} strokeWidth={1.5} />
              {name}
            </span>
            <Favorite name={name} on={favorites.includes(index)} action={() => like(index)} />
          </div>
        </div>
        <div className="reel" aria-label="Preview an environment">
          <IconButton
            cls="circle"
            icon={ChevronLeft}
            label="Previous environment"
            action={() => select((index + 7) % 8)}
          />
          <div className="thumbnails">
            {worlds.slice(start, start + count).map(({ name }, p) => {
              const i = start + p
              return (
                <button
                  key={name}
                  aria-pressed={index === i}
                  title={name}
                  aria-label={'Preview ' + name}
                  onClick={() => select(i)}
                >
                  <img src={thumbnail(i)} alt="" />
                </button>
              )
            })}
          </div>
          <IconButton
            cls="circle"
            icon={ChevronRight}
            label="Next environment"
            action={() => select((index + 1) % 8)}
          />
        </div>
        <div className="counter">
          <span>0{index + 1}</span>
          <i>
            <b style={{ width: (index + 1) * 12.5 + '%' }} />
          </i>
          08
        </div>
      </div>
      <button
        className="scroll"
        aria-label="Scroll to featured environments"
        onClick={() =>
          document
            .getElementById('featured')
            ?.scrollIntoView({ behavior: document.body.classList.contains('still') ? 'instant' : 'smooth' })
        }
      >
        <ChevronDown size={23} strokeWidth={1.4} />
      </button>
    </div>
  )
}

export function Below(props: BrowseProps) {
  const steps = [
    {
      title: 'Choose a world',
      icon: Compass,
      detail:
        'Find a place that fits your mood. Enter to hear its sounds and see the landscape come to life.',
    },
    {
      title: 'Set the atmosphere',
      icon: SlidersHorizontal,
      detail:
        'Open the mixer to layer sounds. Adjust the light and weather, then save a preset to return anytime.',
    },
    {
      title: 'Settle in',
      icon: Timer,
      detail: 'Start a focus session, set a sleep timer, or hide the controls and stay as long as you like.',
    },
  ]
  return (
    <div id="featured" className="wrap below">
      <section>
        <div className="sectionTitle">
          <h2>Featured environments</h2>
          <button className="link" onClick={props.explore}>
            View all <ArrowRight size={17} />
          </button>
        </div>
        <WorldGrid indices={[1, 2, 3, 4]} {...props} compact />
      </section>
      <section>
        <h2>Popular sound mixes</h2>
        <div className="mixCards">
          {collections.map((item) => (
            <button key={item.name} onClick={() => props.playMix(item)}>
              <img loading="lazy" alt="" src={thumbnail(item.index)} />
              <span>
                {item.name}
                <small>{item.description}</small>
              </span>
              <Play size={18} fill="currentColor" />
            </button>
          ))}
        </div>
      </section>
      <section>
        <div className="eyebrow">How it works</div>
        <h2>Make it yours</h2>
        <div className="steps">
          {steps.map(({ title, detail, icon: Icon }, i) => (
            <div key={title}>
              <div>
                <Icon size={24} />
                <span>0{i + 1}</span>
              </div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
