# Studio · Xưởng video

Màn hình duyệt video theo từng cảnh: xem trước, timeline cảnh + phụ đề, gửi yêu cầu sửa cho từng "agent", duyệt cảnh, lưu khung PNG.

## Chạy

```bash
npm install
npm run dev
```

Mở http://localhost:8766

## Dùng

- **Mở video…**: mở file video trên máy (không tải lên đâu cả). Nếu chưa có danh sách cảnh khớp, video được chia thành cảnh 5 giây.
- **Cảnh JSON**: `[{ "id": "s001", "title": "...", "duration": 4.2, "subtitle": "..." }, ...]` (hoặc `{ "scenes": [...] }`).
- **Phụ đề SRT**: nhập phụ đề lên track dưới timeline.
- Phím tắt: Space phát/dừng · ←/→ một khung (Shift = 1 giây) · N viết ghi chú · Ctrl+Enter gửi · Home/End.

Cảnh, phụ đề và ghi chú được lưu trong trình duyệt (localStorage). Hàng đợi agent hiện là **giả lập** (chờ → đang xử lý → xong); chưa nối với agent/render thật.
