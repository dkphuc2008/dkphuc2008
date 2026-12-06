import { layoutScenes, sceneId } from './studio.js'

// A sample project so the studio has something to show before you open your own video.
const LINES = [
  'Năm 1592, quân Nhật đổ bộ lên Busan',
  'Chỉ trong vài tuần, kinh thành Hanyang thất thủ',
  'Nhưng trên biển, mọi chuyện lại khác',
  'Đô đốc Yi Sun-sin chờ đợi trong sương mù',
  'Hạm đội của ông nhỏ hơn rất nhiều',
  'Ông chọn eo biển Gyeonnaeryang làm bẫy',
  'Thuyền Triều Tiên giả vờ rút lui',
  'Hạm đội Nhật đuổi theo ra vùng biển rộng',
  'Rồi đội hình cánh hạc mở ra',
  'Tất cả pháo cùng khai hỏa một lúc',
  'Thuyền Nhật lần lượt bốc cháy',
  'Trận Hansando kết thúc trong một buổi chiều',
  'Tuyến tiếp tế đường biển bị cắt đứt',
  'Vậy tại sao chiến tranh còn kéo dài bảy năm?',
  'Trên đất liền, quân Nhật vẫn rất mạnh',
  'Nghĩa binh nổi dậy khắp các làng',
  'Quân Minh vượt sông Áp Lục sang tiếp viện',
  'Bình Nhưỡng được chiếm lại năm 1593',
  'Rồi hai bên bước vào đàm phán',
  'Đàm phán kéo dài suốt nhiều năm',
  'Không bên nào chịu nhượng bộ',
  'Năm 1597, quân Nhật quay trở lại',
  'Yi Sun-sin bị bắt giam vì bị vu oan',
  'Hạm đội Triều Tiên gần như bị xóa sổ',
  'Ông được phục chức với chỉ mười ba chiến thuyền',
  'Tại Myeongnyang, mười ba chống hơn một trăm',
  'Dòng nước xiết đổi chiều đúng lúc',
  'Một chiến thắng gần như không thể tin nổi',
  'Năm 1598, Toyotomi Hideyoshi qua đời',
  'Quân Nhật bắt đầu rút về nước',
  'Trận Noryang là trận cuối cùng',
  'Yi Sun-sin trúng đạn giữa trận',
  '“Đừng báo tin ta chết”',
  'Chiến tranh kết thúc sau bảy năm',
  'Nhưng cái giá phải trả thì vô cùng lớn',
]

// Small seeded random so the sample looks the same on every load.
function rng(seed) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

export function demoProject() {
  const rand = rng(1592)
  const scenes = layoutScenes(
    LINES.map((line, i) => ({
      id: sceneId(i),
      title: line,
      duration: Math.round((2.4 + rand() * 4.6) * 100) / 100,
      subtitle: line,
    })),
  )
  const subtitles = scenes.map((s) => ({ start: s.start + 0.15, end: s.start + s.duration - 0.15, text: s.subtitle }))
  return {
    id: 'demo-han-san-do-1592',
    name: 'han-san-do-1592',
    title: 'Hải quân Triều Tiên thắng ở Hansando, sao chiến tranh Imjin vẫn kéo dài 7 năm?',
    scenes,
    subtitles,
  }
}
