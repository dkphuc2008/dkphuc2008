import {
  AGENTS,
  CATEGORIES,
  STAGE_LABEL,
  SCENE_STATUS_LABEL,
  agentName,
  categoryLabel,
  requestStage,
  timecode,
} from '../lib/studio.js'

export default function SidePanel({
  scene,
  status,
  time,
  draft,
  setDraft,
  noteRef,
  requests,
  now,
  watching,
  setWatching,
  onSend,
  onApprove,
  onSavePng,
  onRerender,
  onSeek,
  onDeleteRequest,
}) {
  const agent = AGENTS.find((a) => a.id === draft.agent)
  const active = requests.filter((r) => requestStage(r, now) !== 'done')
  const doneCount = requests.length - active.length
  const latest = active[0] ?? requests[0]

  return (
    <aside className="side">
      <section>
        <h3>Cảnh hiện tại</h3>
        {scene ? (
          <div className="scene-info">
            <div>
              <b>{scene.id}</b> · {scene.title}
            </div>
            <div className="muted">
              bắt đầu {timecode(scene.start)} · dài {scene.duration.toFixed(2)} s ·{' '}
              <span className={`pill st-${status}`}>{SCENE_STATUS_LABEL[status]}</span>
            </div>
          </div>
        ) : (
          <div className="muted">Chưa có cảnh nào.</div>
        )}
      </section>

      <section>
        <h3>Yêu cầu sửa</h3>
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={`chip ${draft.category === c.id ? 'on' : ''}`}
              onClick={() => setDraft({ ...draft, category: c.id, agent: c.agent })}
            >
              {c.label}
            </button>
          ))}
        </div>
        <select value={draft.agent} onChange={(e) => setDraft({ ...draft, agent: e.target.value })}>
          {AGENTS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <p className="muted small">
          {agent.name}: {agent.desc}.
        </p>
        <textarea
          ref={noteRef}
          rows={3}
          placeholder={draft.wholeVideo ? 'Cần sửa gì cho cả video?' : 'Cần sửa gì? (gửi thẳng cho agent phụ trách, chỉ cảnh này)'}
          value={draft.text}
          onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSend()
          }}
        />
        <div className="checks">
          <label>
            <input type="checkbox" checked={draft.markTime} onChange={(e) => setDraft({ ...draft, markTime: e.target.checked })} />
            đánh dấu thời điểm {timecode(time)}
          </label>
          <label>
            <input
              type="checkbox"
              checked={draft.wholeVideo}
              onChange={(e) => setDraft({ ...draft, wholeVideo: e.target.checked })}
            />
            ghi chú cho cả video
          </label>
        </div>
        <div className="actions">
          <button className="primary" onClick={onSend} disabled={!draft.text.trim()}>
            Gửi cho agent
          </button>
          <button onClick={onApprove} disabled={!scene}>
            {scene?.approved ? 'Bỏ duyệt' : 'Duyệt cảnh'}
          </button>
          <button onClick={onSavePng}>Lưu khung PNG</button>
          <button onClick={onRerender} disabled={!scene}>
            Render lại cảnh này
          </button>
        </div>
      </section>

      <section>
        <div className="row-between">
          <h3>Băng chuyền</h3>
          <label className="small">
            <input type="checkbox" checked={watching} onChange={(e) => setWatching(e.target.checked)} /> tự cập nhật
          </label>
        </div>
        {requests.length ? (
          <div className="queue-summary">
            <div>
              <b>{active.length ? 'Đang chạy' : 'Xong hết'}</b> · {doneCount}/{requests.length} yêu cầu đã xử lý
            </div>
            {latest && (
              <div className="muted small">
                mới nhất: {latest.sceneId ?? 'cả video'} → {agentName(latest.agent)} ({STAGE_LABEL[requestStage(latest, now)]})
              </div>
            )}
          </div>
        ) : (
          <div className="muted small">Chưa gửi yêu cầu nào.</div>
        )}
      </section>

      <section className="notes">
        <h3>Ghi chú của video này</h3>
        {requests.length === 0 && <div className="muted small">Ghi chú bạn gửi sẽ hiện ở đây.</div>}
        {requests.map((r) => {
          const stage = requestStage(r, now)
          return (
            <div key={r.id} className={`note stage-${stage}`}>
              <div className="note-head">
                <button
                  className="link"
                  disabled={r.time == null}
                  onClick={() => r.time != null && onSeek(r.time)}
                  title={r.time != null ? 'Nhảy tới thời điểm này' : undefined}
                >
                  {r.sceneId ?? 'cả video'}
                  {r.time != null && ` · ${timecode(r.time)}`}
                </button>
                <span className={`pill stage ${stage}`}>{STAGE_LABEL[stage]}</span>
                <button className="x" onClick={() => onDeleteRequest(r.id)} title="Xóa">
                  ×
                </button>
              </div>
              <div className="muted small">
                {categoryLabel(r.category)} → {agentName(r.agent)}
              </div>
              <div>{r.text}</div>
            </div>
          )
        })}
      </section>
    </aside>
  )
}
