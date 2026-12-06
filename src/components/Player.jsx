import { timecode } from '../lib/studio.js'

// The preview area: your own video if one is open, otherwise a drawn stand-in for each scene.
export default function Player({ videoRef, videoUrl, scene, sceneIndex, time, subtitle, loopScene, onVideoMeta }) {
  const hue = ((sceneIndex ?? 0) * 47) % 360
  const progress = scene ? Math.min(1, Math.max(0, (time - scene.start) / scene.duration)) : 0
  const badge = `${loopScene ? 'LẶP CẢNH' : 'VIDEO GHÉP'} · ${scene ? scene.id : '—'}`

  return (
    <div className="player">
      <div className="frame">
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            className="frame-media"
            playsInline
            onLoadedMetadata={(e) => onVideoMeta(e.currentTarget.duration)}
          />
        ) : (
          <div
            className="frame-media placeholder"
            style={{
              background: `radial-gradient(circle at 30% 30%, hsl(${hue} 55% 46%), hsl(${(hue + 40) % 360} 50% 18%))`,
            }}
          >
            <div className="ph-id">{scene?.id}</div>
            <div className="ph-title">{scene?.title}</div>
            <div className="ph-progress">
              <span style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        )}
        <div className="frame-badge">{badge}</div>
        <div className="frame-time">{timecode(time)}</div>
        {subtitle && <div className="frame-sub">{subtitle}</div>}
      </div>
    </div>
  )
}
