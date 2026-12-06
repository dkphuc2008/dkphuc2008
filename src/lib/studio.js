// Shared constants and helpers for the studio.

export const FPS = 30

// Timecode as mm:ss:ff (frames at FPS), like an editing timeline.
export function timecode(t) {
  const total = Math.max(0, t)
  const m = Math.floor(total / 60)
  const s = Math.floor(total % 60)
  const f = Math.floor((total - Math.floor(total)) * FPS)
  return [m, s, f].map((n) => String(n).padStart(2, '0')).join(':')
}

// Short clock as mm:ss (or h:mm:ss for long videos).
export function clock(t) {
  const total = Math.max(0, Math.round(t))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export const CATEGORIES = [
  { id: 'image', label: 'Hình ảnh cảnh quay', agent: 'illustrator' },
  { id: 'camera', label: 'Máy quay / nhịp / chuyển cảnh', agent: 'director' },
  { id: 'speech', label: 'Lời thoại / dịch / dữ kiện', agent: 'writer' },
  { id: 'period', label: 'Thời đại / trang phục / màu', agent: 'historian' },
  { id: 'sound', label: 'Âm thanh / nhạc', agent: 'sound' },
  { id: 'render', label: 'Render lỗi', agent: 'render' },
]

export const AGENTS = [
  { id: 'illustrator', name: 'Họa sĩ minh họa', desc: 'nét vẽ, bố cục, thứ xuất hiện hoặc biến mất trong cảnh, chi tiết vẽ sai' },
  { id: 'director', name: 'Đạo diễn hình ảnh', desc: 'góc máy, chuyển động máy, nhịp dựng, chuyển cảnh' },
  { id: 'writer', name: 'Biên kịch & dịch thuật', desc: 'lời thoại, phụ đề, bản dịch, dữ kiện trong lời dẫn' },
  { id: 'historian', name: 'Cố vấn lịch sử', desc: 'đúng thời đại, trang phục, vũ khí, kiến trúc, màu sắc' },
  { id: 'sound', name: 'Kỹ sư âm thanh', desc: 'giọng đọc, hiệu ứng, nhạc nền, độ to nhỏ' },
  { id: 'render', name: 'Kỹ thuật render', desc: 'khung hình hỏng, giật, đen hình, lỗi xuất file' },
]

export const agentName = (id) => AGENTS.find((a) => a.id === id)?.name ?? id
export const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? id

// A request moves through the queue on its own: waiting, then working, then done.
const WAIT_MS = 4000
const WORK_MS = 12000
export function requestStage(req, now) {
  const age = now - req.sentAt
  if (age < WAIT_MS) return 'waiting'
  if (age < WAIT_MS + WORK_MS) return 'working'
  return 'done'
}
export const STAGE_LABEL = { waiting: 'chờ điều phối', working: 'đang xử lý', done: 'xong' }

export const SCENE_STATUS_LABEL = {
  rendered: 'đã render',
  fixing: 'đang sửa',
  fixed: 'đã sửa',
  approved: 'đã duyệt',
}

export function sceneStatus(scene, requests, now) {
  if (scene.approved) return 'approved'
  const mine = requests.filter((r) => r.sceneId === scene.id)
  if (mine.some((r) => requestStage(r, now) !== 'done')) return 'fixing'
  if (mine.length) return 'fixed'
  return 'rendered'
}

// Give scenes consecutive start times from their durations.
export function layoutScenes(scenes) {
  let t = 0
  return scenes.map((s) => {
    const start = typeof s.start === 'number' ? s.start : t
    t = start + s.duration
    return { ...s, start }
  })
}

export function sceneAt(scenes, t) {
  if (!scenes.length) return null
  for (let i = scenes.length - 1; i >= 0; i--) {
    if (t >= scenes[i].start) return scenes[i]
  }
  return scenes[0]
}

export const sceneId = (i) => `s${String(i + 1).padStart(3, '0')}`

// Split a video of known length into even scenes.
export function splitEvenly(duration, step = 5) {
  const out = []
  for (let t = 0, i = 0; t < duration - 0.01; t += step, i++) {
    out.push({ id: sceneId(i), start: t, duration: Math.min(step, duration - t), title: `Cảnh ${i + 1}` })
  }
  return out
}

// Parse SRT text into [{start, end, text}].
export function parseSrt(text) {
  const toSec = (s) => {
    const [h, m, rest] = s.trim().split(':')
    const [sec, ms] = rest.split(/[,.]/)
    return +h * 3600 + +m * 60 + +sec + (+ms || 0) / 1000
  }
  return text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.trim().split('\n')
      const i = lines.findIndex((l) => l.includes('-->'))
      if (i < 0) return null
      const [a, b] = lines[i].split('-->')
      return { start: toSec(a), end: toSec(b.split(' ').filter(Boolean)[0]), text: lines.slice(i + 1).join(' ') }
    })
    .filter(Boolean)
}

// Accepts [{id?, duration, start?, title?, subtitle?}] or {scenes: [...]}.
export function parseScenesJson(text) {
  const data = JSON.parse(text)
  const list = Array.isArray(data) ? data : data.scenes
  if (!Array.isArray(list) || !list.length) throw new Error('Không thấy danh sách cảnh')
  return layoutScenes(
    list.map((s, i) => {
      const duration = Number(s.duration ?? s.dur ?? (s.end != null && s.start != null ? s.end - s.start : NaN))
      if (!(duration > 0)) throw new Error(`Cảnh thứ ${i + 1} thiếu duration`)
      return {
        id: String(s.id ?? sceneId(i)),
        title: s.title ?? s.name ?? `Cảnh ${i + 1}`,
        duration,
        ...(typeof s.start === 'number' ? { start: s.start } : {}),
        ...(s.subtitle ? { subtitle: s.subtitle } : {}),
      }
    }),
  )
}
