import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Player from './components/Player.jsx'
import Timeline from './components/Timeline.jsx'
import SidePanel from './components/SidePanel.jsx'
import { demoProject } from './lib/demo.js'
import {
  FPS,
  SCENE_STATUS_LABEL,
  STAGE_LABEL,
  agentName,
  categoryLabel,
  clock,
  parseScenesJson,
  parseSrt,
  requestStage,
  sceneAt,
  sceneStatus,
  splitEvenly,
  timecode,
} from './lib/studio.js'
import './App.css'

const STORE_KEY = 'studio-state-v1'
const TABS = [
  { id: 'studio', label: 'Studio' },
  { id: 'scenes', label: 'Cảnh' },
  { id: 'requests', label: 'Yêu cầu' },
]

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY))
    if (saved?.project?.scenes?.length) return saved
  } catch {
    /* fall back to the sample project */
  }
  return { project: demoProject(), requests: [] }
}

const emptyDraft = { category: 'image', agent: 'illustrator', text: '', markTime: true, wholeVideo: false }

export default function App() {
  const [{ project, requests }, setStore] = useState(loadState)
  const [tab, setTab] = useState('studio')
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [loopScene, setLoopScene] = useState(false)
  const [pps, setPps] = useState(28)
  const [videoUrl, setVideoUrl] = useState(null)
  const [videoDuration, setVideoDuration] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [watching, setWatching] = useState(true)
  const [now, setNow] = useState(() => Date.now())
  const [toast, setToast] = useState(null)
  const videoRef = useRef(null)
  const noteRef = useRef(null)
  const timeRef = useRef(0)
  useEffect(() => {
    timeRef.current = time
  }, [time])

  useEffect(() => {
    localStorage.setItem(STORE_KEY, JSON.stringify({ project, requests }))
  }, [project, requests])

  // The queue advances on its own; "tự cập nhật" keeps this clock ticking.
  useEffect(() => {
    if (!watching) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [watching])

  const flash = useCallback((msg) => {
    setToast(msg)
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2500)
  }, [])

  const scenes = project.scenes
  const sceneEnd = scenes.length ? scenes.at(-1).start + scenes.at(-1).duration : 0
  const duration = videoDuration ?? sceneEnd
  const scene = sceneAt(scenes, time)
  const sceneIndex = scene ? scenes.indexOf(scene) : -1
  const subtitle = project.subtitles.find((s) => time >= s.start && time < s.end)?.text
  const statuses = useMemo(
    () => Object.fromEntries(scenes.map((s) => [s.id, sceneStatus(s, requests, now)])),
    [scenes, requests, now],
  )

  const seek = useCallback(
    (t) => {
      const clamped = Math.min(duration, Math.max(0, t))
      setTime(clamped)
      if (videoRef.current) videoRef.current.currentTime = clamped
    },
    [duration],
  )

  // Playback clock: follow the video when there is one, otherwise run our own.
  useEffect(() => {
    const video = videoRef.current
    if (!playing) {
      video?.pause()
      return
    }
    if (video) video.play().catch(() => setPlaying(false))
    let raf
    let last = performance.now()
    const tick = (ts) => {
      const dt = (ts - last) / 1000
      last = ts
      let t = video ? video.currentTime : timeRef.current + dt
      const cur = sceneAt(scenes, timeRef.current)
      if (loopScene && cur && t >= cur.start + cur.duration) {
        t = cur.start
        if (video) video.currentTime = t
      }
      if (t >= duration) {
        setTime(duration)
        setPlaying(false)
        return
      }
      setTime(t)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, loopScene, scenes, duration, videoUrl])

  const togglePlay = useCallback(() => {
    if (!playing && time >= duration - 0.01) seek(0)
    setPlaying((p) => !p)
  }, [playing, time, duration, seek])

  const jumpScene = useCallback(
    (dir) => {
      if (!scenes.length) return
      const i = Math.min(scenes.length - 1, Math.max(0, sceneIndex + dir))
      // "Back" from inside a scene first returns to its start.
      if (dir < 0 && scene && time - scene.start > 0.3) seek(scene.start)
      else seek(scenes[i].start)
    },
    [scenes, sceneIndex, scene, time, seek],
  )

  // Keyboard: space plays, arrows step a frame (Shift = 1 s), N jumps to the note box.
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (tab !== 'studio') return
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        setPlaying(false)
        const d = (e.shiftKey ? 1 : 1 / FPS) * (e.key === 'ArrowLeft' ? -1 : 1)
        seek(timeRef.current + d)
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setPlaying(false)
        noteRef.current?.focus()
      } else if (e.key === 'Home') seek(0)
      else if (e.key === 'End') seek(duration)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tab, togglePlay, seek, duration])

  const updateProject = (patch) => setStore((s) => ({ ...s, project: { ...s.project, ...patch } }))
  const setRequests = (fn) => setStore((s) => ({ ...s, requests: fn(s.requests) }))

  const addRequest = (req) =>
    setRequests((list) => [{ id: crypto.randomUUID(), sentAt: Date.now(), ...req }, ...list])

  const send = () => {
    if (!draft.text.trim()) return
    addRequest({
      sceneId: draft.wholeVideo ? null : scene?.id ?? null,
      time: draft.markTime ? time : null,
      category: draft.category,
      agent: draft.agent,
      text: draft.text.trim(),
    })
    setNow(Date.now())
    setDraft((d) => ({ ...d, text: '' }))
    flash(`Đã gửi cho ${agentName(draft.agent)}`)
  }

  const toggleApprove = () => {
    if (!scene) return
    updateProject({ scenes: scenes.map((s) => (s.id === scene.id ? { ...s, approved: !s.approved } : s)) })
    flash(scene.approved ? `Đã bỏ duyệt ${scene.id}` : `Đã duyệt ${scene.id}`)
  }

  const rerender = () => {
    if (!scene) return
    addRequest({ sceneId: scene.id, time: null, category: 'render', agent: 'render', text: 'Render lại chỉ cảnh này' })
    setNow(Date.now())
    flash(`Đã xếp ${scene.id} vào hàng render lại`)
  }

  const savePng = () => {
    const canvas = document.createElement('canvas')
    const video = videoRef.current
    canvas.width = video?.videoWidth || 1280
    canvas.height = video?.videoHeight || 720
    const ctx = canvas.getContext('2d')
    if (video) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    } else {
      const hue = (Math.max(0, sceneIndex) * 47) % 360
      const g = ctx.createRadialGradient(380, 220, 40, 640, 360, 900)
      g.addColorStop(0, `hsl(${hue} 55% 46%)`)
      g.addColorStop(1, `hsl(${(hue + 40) % 360} 50% 18%)`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 1280, 720)
      ctx.fillStyle = 'rgba(255,255,255,.9)'
      ctx.textAlign = 'center'
      ctx.font = 'bold 96px system-ui'
      ctx.fillText(scene?.id ?? '', 640, 330)
      ctx.font = '36px system-ui'
      ctx.fillText(scene?.title ?? '', 640, 400)
    }
    if (subtitle) {
      ctx.font = `bold ${Math.round(canvas.height / 22)}px system-ui`
      ctx.textAlign = 'center'
      ctx.lineWidth = 6
      ctx.strokeStyle = 'rgba(0,0,0,.8)'
      ctx.strokeText(subtitle, canvas.width / 2, canvas.height * 0.92)
      ctx.fillStyle = '#fff'
      ctx.fillText(subtitle, canvas.width / 2, canvas.height * 0.92)
    }
    const a = document.createElement('a')
    a.download = `${project.name}-${scene?.id ?? 'frame'}-${timecode(time).replaceAll(':', '-')}.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
    flash('Đã lưu khung hình PNG')
  }

  // --- Opening your own files ---
  const openVideo = (file) => {
    if (!file) return
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    setPlaying(false)
    setTime(0)
    setVideoDuration(null)
    setVideoUrl(URL.createObjectURL(file))
    updateProject({ videoName: file.name })
  }

  const onVideoMeta = (d) => {
    setVideoDuration(d)
    // If the scene list doesn't match this video, split it into 5-second scenes.
    if (Math.abs(sceneEnd - d) > 1) {
      const name = (project.videoName ?? 'video').replace(/\.[^.]+$/, '')
      setStore(() => ({
        requests: [],
        project: { id: `video-${Date.now()}`, name, title: project.videoName ?? name, videoName: project.videoName, scenes: splitEvenly(d), subtitles: [] },
      }))
      flash('Đã chia video thành các cảnh 5 giây. Nhập file cảnh JSON nếu bạn có sẵn.')
    }
  }

  const readFile = (file, fn) => {
    if (!file) return
    file.text().then((text) => {
      try {
        fn(text)
      } catch (err) {
        flash(`Không đọc được ${file.name}: ${err.message}`)
      }
    })
  }

  const importScenes = (file) =>
    readFile(file, (text) => {
      const list = parseScenesJson(text)
      const subs = list.filter((s) => s.subtitle).map((s) => ({ start: s.start + 0.1, end: s.start + s.duration - 0.1, text: s.subtitle }))
      updateProject({ scenes: list, ...(subs.length ? { subtitles: subs } : {}) })
      seek(0)
      flash(`Đã nhập ${list.length} cảnh`)
    })

  const importSrt = (file) =>
    readFile(file, (text) => {
      const subs = parseSrt(text)
      if (!subs.length) throw new Error('không có dòng phụ đề nào')
      updateProject({ subtitles: subs })
      flash(`Đã nhập ${subs.length} dòng phụ đề`)
    })

  const resetDemo = () => {
    if (!confirm('Quay lại dự án mẫu? Cảnh, phụ đề và ghi chú hiện tại sẽ bị xóa.')) return
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    setVideoUrl(null)
    setVideoDuration(null)
    setPlaying(false)
    setTime(0)
    setStore({ project: demoProject(), requests: [] })
  }

  const goToScene = (s) => {
    setTab('studio')
    seek(s.start)
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">Studio</div>
        <div className="project-name" title={project.videoName ?? ''}>
          {project.name}
        </div>
        <div className="project-meta">
          <span className="project-title">{project.title}</span>
          <span className="muted"> · {scenes.length} cảnh · {clock(duration)}</span>
        </div>
        <nav>
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === 'studio' && (
        <main className="studio">
          <div className="left">
            <Player
              videoRef={videoRef}
              videoUrl={videoUrl}
              scene={scene}
              sceneIndex={sceneIndex}
              time={time}
              subtitle={subtitle}
              loopScene={loopScene}
              onVideoMeta={onVideoMeta}
            />

            <div className="transport">
              <div className="tc">{timecode(time)}</div>
              <button onClick={() => seek(0)} title="Về đầu (Home)">⏮</button>
              <button onClick={() => jumpScene(-1)} title="Cảnh trước">◀</button>
              <button className="play" onClick={togglePlay} title="Phát / dừng (Space)">
                {playing ? '❚❚' : '▶'}
              </button>
              <button onClick={() => jumpScene(1)} title="Cảnh sau">▶</button>
              <button onClick={() => seek(duration)} title="Về cuối (End)">⏭</button>
              <div className="seg">
                <button className={!loopScene ? 'on' : ''} onClick={() => setLoopScene(false)}>
                  Video ghép
                </button>
                <button className={loopScene ? 'on' : ''} onClick={() => setLoopScene(true)}>
                  Lặp cảnh
                </button>
              </div>
              <div className="files">
                <label className="file-btn">
                  Mở video…
                  <input type="file" accept="video/*" onChange={(e) => openVideo(e.target.files[0])} hidden />
                </label>
                <label className="file-btn">
                  Cảnh JSON
                  <input type="file" accept=".json,application/json" onChange={(e) => (importScenes(e.target.files[0]), (e.target.value = ''))} hidden />
                </label>
                <label className="file-btn">
                  Phụ đề SRT
                  <input type="file" accept=".srt" onChange={(e) => (importSrt(e.target.files[0]), (e.target.value = ''))} hidden />
                </label>
              </div>
              <label className="zoom">
                Zoom
                <input type="range" min="6" max="160" value={pps} onChange={(e) => setPps(+e.target.value)} />
              </label>
            </div>

            <div className="tl-info">
              <span>
                {scene ? `${scene.id} · ${(time - scene.start).toFixed(2)} / ${scene.duration.toFixed(2)} s` : '—'}
                {project.videoName && !videoUrl && (
                  <span className="warn"> · mở lại video “{project.videoName}” để xem hình thật</span>
                )}
              </span>
              <span className="muted">bấm vào thước/cảnh để tua · ←/→ một khung (Shift = 1 s) · Space phát · N ghi chú</span>
            </div>

            <Timeline
              scenes={scenes}
              subtitles={project.subtitles}
              duration={duration}
              time={time}
              pps={pps}
              statuses={statuses}
              selectedId={scene?.id}
              playing={playing}
              onSeek={(t) => {
                setPlaying(false)
                seek(t)
              }}
            />
          </div>

          <SidePanel
            scene={scene}
            status={scene ? statuses[scene.id] : null}
            time={time}
            draft={draft}
            setDraft={setDraft}
            noteRef={noteRef}
            requests={requests}
            now={now}
            watching={watching}
            setWatching={setWatching}
            onSend={send}
            onApprove={toggleApprove}
            onSavePng={savePng}
            onRerender={rerender}
            onSeek={(t) => {
              setPlaying(false)
              seek(t)
            }}
            onDeleteRequest={(id) => setRequests((list) => list.filter((r) => r.id !== id))}
          />
        </main>
      )}

      {tab === 'scenes' && (
        <main className="page">
          <div className="page-head">
            <h2>Danh sách cảnh</h2>
            <span className="muted">
              {scenes.filter((s) => s.approved).length}/{scenes.length} cảnh đã duyệt
            </span>
            <button onClick={resetDemo}>Quay lại dự án mẫu</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Cảnh</th>
                <th>Nội dung</th>
                <th>Bắt đầu</th>
                <th>Dài</th>
                <th>Trạng thái</th>
                <th>Yêu cầu</th>
              </tr>
            </thead>
            <tbody>
              {scenes.map((s) => (
                <tr key={s.id} onClick={() => goToScene(s)}>
                  <td><b>{s.id}</b></td>
                  <td>{s.title}</td>
                  <td className="mono">{timecode(s.start)}</td>
                  <td className="mono">{s.duration.toFixed(2)} s</td>
                  <td><span className={`pill st-${statuses[s.id]}`}>{SCENE_STATUS_LABEL[statuses[s.id]]}</span></td>
                  <td>{requests.filter((r) => r.sceneId === s.id).length || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </main>
      )}

      {tab === 'requests' && (
        <main className="page">
          <div className="page-head">
            <h2>Tất cả yêu cầu sửa</h2>
            <span className="muted">{requests.length} yêu cầu</span>
          </div>
          {requests.length === 0 ? (
            <p className="muted">Chưa có yêu cầu nào. Gửi từ tab Studio.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Cảnh</th>
                  <th>Thời điểm</th>
                  <th>Loại</th>
                  <th>Agent</th>
                  <th>Nội dung</th>
                  <th>Tiến độ</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const s = scenes.find((x) => x.id === r.sceneId)
                  return (
                    <tr key={r.id} onClick={() => (setTab('studio'), seek(r.time ?? s?.start ?? 0))}>
                      <td><b>{r.sceneId ?? 'cả video'}</b></td>
                      <td className="mono">{r.time != null ? timecode(r.time) : ''}</td>
                      <td>{categoryLabel(r.category)}</td>
                      <td>{agentName(r.agent)}</td>
                      <td>{r.text}</td>
                      <td><span className={`pill stage ${requestStage(r, now)}`}>{STAGE_LABEL[requestStage(r, now)]}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </main>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
