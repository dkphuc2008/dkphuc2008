import { useEffect, useRef } from 'react'
import { clock, SCENE_STATUS_LABEL } from '../lib/studio.js'

const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300]

export default function Timeline({ scenes, subtitles, duration, time, pps, statuses, selectedId, playing, onSeek }) {
  const scrollRef = useRef(null)
  const width = Math.max(1, duration * pps)
  const step = STEPS.find((s) => s * pps >= 60) ?? 600
  const ticks = []
  for (let t = 0; t <= duration; t += step) ticks.push(t)
  const x = time * pps

  // Keep the playhead in view while playing or after a jump.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (x < el.scrollLeft + 40 || x > el.scrollLeft + el.clientWidth - 40) {
      el.scrollLeft = Math.max(0, x - (playing ? 80 : el.clientWidth / 2))
    }
  }, [x, playing])

  const seekFromEvent = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    onSeek(Math.min(duration, Math.max(0, (e.clientX - rect.left) / pps)))
  }

  return (
    <div className="timeline" ref={scrollRef}>
      <div className="tl-inner" style={{ width }} onMouseDown={seekFromEvent}>
        <div className="tl-ruler">
          {ticks.map((t) => (
            <div key={t} className="tl-tick" style={{ left: t * pps }}>
              {clock(t)}
            </div>
          ))}
        </div>
        <div className="tl-track tl-scenes">
          {scenes.map((s) => (
            <div
              key={s.id}
              className={`tl-scene st-${statuses[s.id]} ${s.id === selectedId ? 'is-current' : ''}`}
              style={{ left: s.start * pps, width: Math.max(2, s.duration * pps - 2) }}
              title={`${s.id} · ${s.title} · ${s.duration.toFixed(2)} s · ${SCENE_STATUS_LABEL[statuses[s.id]]}`}
            >
              <b>{s.id}</b>
              <span>
                {s.duration.toFixed(2)} s · {SCENE_STATUS_LABEL[statuses[s.id]]}
              </span>
            </div>
          ))}
        </div>
        <div className="tl-track tl-subs">
          {subtitles.map((sub, i) => (
            <div
              key={i}
              className="tl-sub"
              style={{ left: sub.start * pps, width: Math.max(2, (sub.end - sub.start) * pps - 1) }}
              title={sub.text}
            >
              {sub.text}
            </div>
          ))}
        </div>
        <div className="tl-playhead" style={{ left: x }} />
      </div>
    </div>
  )
}
