# QLCV Pro — Web App Quản Lý Công Việc

Ứng dụng web quản lý công việc hiện đại bằng tiếng Việt, được thiết kế lấy cảm hứng từ các dự án mã nguồn mở nổi bật trên GitHub như **Plane** (`makeplane/plane`), **Planka** (`planka-app/planka`), **Vikunja** (`go-vikunja/vikunja`) và **Taskflow** (`Yunusisback/taskflow`).

## Tính năng nổi bật

- **Đăng nhập, Đăng ký & Phân quyền theo Dự án + Vai trò (RBAC)**:
  - **Quản trị viên (`admin`)**: Toàn quyền dự án, công việc, thành viên, phân quyền và xuất/nhập dữ liệu.
  - **Chủ dự án (Project Owner)**: Chỉ Quản trị viên hoặc Chủ dự án mới có quyền xóa dự án, thêm/bớt thành viên trong dự án, giao nhiệm vụ và cập nhật công việc của mọi người trong dự án đó.
  - **Thành viên (`member` / thành viên trong dự án khác)**: Chỉ thực hiện và cập nhật các nhiệm vụ được giao cho mình.
  - **Người xem (`viewer`)**: Chỉ xem dữ liệu, biểu đồ, lịch biểu và báo cáo (không chỉnh sửa).
  - Tài khoản mẫu (mật khẩu mặc định `123456`): `minhanh@qlcv.vn` (Admin), `quocbao@qlcv.vn` (Quản lý), `thaonguyen@qlcv.vn` (Thành viên), `hoangnam@qlcv.vn` (Người xem).
- **6 chế độ làm việc linh hoạt**:
  - **Tổng quan (Dashboard)**: Thẻ KPI (Tổng công việc, Đang thực hiện, Hoàn thành, Quá hạn), biểu đồ vòng tròn tiến độ, phân bổ theo trạng thái & độ ưu tiên, danh sách việc sắp đến hạn và nhật ký hoạt động.
  - **Bảng Kanban**: Kéo thả mượt mà giữa 4 cột (`Cần làm`, `Đang làm`, `Chờ duyệt`, `Hoàn thành`) với `@dnd-kit`, thanh tiến độ việc con (subtasks), nhãn ưu tiên, hạn chót và menu chuyển nhanh trên di động.
  - **Danh sách (List View)**: Bảng chi tiết có sắp xếp theo tiêu đề, trạng thái, độ ưu tiên, hạn chót; đánh dấu hoàn thành nhanh.
  - **Ma trận ưu tiên (Eisenhower Matrix)**: Tự động phân loại công việc đang mở vào 4 ô (*Làm ngay*, *Lên lịch làm*, *Giao việc / Xử lý nhanh*, *Để sau*) kèm nút hoàn thành, ghim MIT và Pomodoro 1 chạm.
  - **Timeline (Gantt)**: Biểu đồ lộ trình công việc theo ngày (`2 tuần`, `1 tháng`, `2 tháng`), nhóm theo dự án hoặc thành viên, dời lịch nhanh ±1 ngày và đặt lịch cho việc chưa có ngày.
  - **Lịch biểu (Calendar View)**: Lịch Tháng & Tuần tiếng Việt (`T2` – `CN`), hiển thị công việc nhiều ngày liên tục, xem tất cả việc trong ngày và tạo nhanh công việc trực tiếp trên từng ngày.
  - **Quản lý thành viên**: Thêm/sửa/xóa thành viên (tên, vai trò, email, màu đại diện), theo dõi khối lượng công việc và giao nhanh việc chưa có người phụ trách.
- **Quản lý đa dự án & Thành viên**: Tạo/sửa/xóa dự án với màu nhận diện riêng, lọc theo từng dự án hoặc xem tất cả.
- **Chi tiết công việc phong phú**: Subtasks có thanh tiến độ, bình luận, gắn nhiều nhãn (tags), ước tính giờ làm, hạn chót.
- **Tìm kiếm & Bộ lọc thông minh**: Tìm kiếm tức thì (`Ctrl+K`), lọc theo độ ưu tiên, trạng thái, thành viên, nhãn và công việc quá hạn.
- **Hôm nay (Tập trung hàng ngày & MIT)**: Ghim tối đa **3 việc trọng tâm hôm nay (MIT)**, xem việc quá hạn (có nút dời sang hôm nay 1 chạm), việc cần làm hôm nay, việc sắp tới 7 ngày, ô thêm việc nhanh (`Enter`) và **Tổng kết cuối ngày (2 phút)** để rà soát & sao chép gửi Zalo.
- **Công việc lặp lại định kỳ & Giới hạn WIP trên Kanban**: Tự động tạo công việc cho kỳ tiếp theo khi hoàn thành việc lặp (`Hàng ngày / Hàng tuần / Hàng tháng`) và cảnh báo **giới hạn WIP** ở cột `Đang làm` trên Kanban để tránh ôm đồm nhiều việc cùng lúc.
- **Báo cáo tiến độ nhanh**: Tự động tổng hợp báo cáo theo ngày/tuần/dự án với nút **Sao chép gửi Zalo / Chat** và **In / Lưu PDF**.
- **Bảng lệnh nhanh (`Ctrl+K`) & Trung tâm thông báo**: Tìm kiếm tức thì công việc, dự án, thành viên hoặc chạy lệnh nhanh; chuông thông báo nhắc việc quá hạn, sắp đến hạn và hoạt động nhóm.
- **Trợ lý AI (Gemini qua Supabase Edge Function — Phân quyền bởi Quản trị viên)**: Tích hợp `ai-assistant` Edge Function xác thực JWT + `access_role = 'admin'` hoặc `can_use_ai = true` ở cả server và UI (Quản trị viên có thể cấp/thu hồi quyền AI cho từng thành viên trong mục **Thành viên**), hỗ trợ tạo việc bằng tiếng Việt tự nhiên, AI chia nhỏ checklist (`subtasks`), lập kế hoạch tập trung hôm nay, tóm tắt báo cáo gửi Zalo và hỏi-đáp tiến độ dự án (không lộ API Key ở frontend).
- **Bấm giờ làm việc (Time Tracker) & Bộ đếm giờ Pomodoro + Zen Mode**: Bấm giờ trực tiếp theo từng công việc hoặc dùng **Pomodoro** (25/5/15, mẫu 50/10, 15/3), **Chế độ Tập trung Toàn màn hình (Zen Mode)**, **Thông báo trình duyệt (Desktop Notification)**, chuông Web Audio, pill đếm ngược trên thanh tiêu đề và tự động ghi nhận thời gian vào công việc trên Supabase.
- **Mẫu công việc tùy chỉnh & Phụ thuộc công việc**: Lưu nhanh công việc hiện tại thành mẫu dùng lại 1 chạm và gắn ràng buộc *"Chờ việc tiền đề"* để cảnh báo trên Kanban/Hôm nay khi việc trước chưa xong.
- **Thao tác hàng loạt & Xuất báo cáo Excel (CSV)**: Chọn nhiều dòng trong Danh sách để đổi trạng thái/ưu tiên/người thực hiện/xóa hàng loạt và xuất file `.csv` chuẩn UTF-8 mở mượt trong Excel.
- **Hồ sơ cá nhân & Đổi mật khẩu**: Mỗi thành viên tự cập nhật tên, chức vụ, màu avatar và đổi mật khẩu bảo mật.
- **Cơ sở dữ liệu & Đồng bộ thời gian thực (Supabase PostgreSQL + Auth + Realtime)**:
  - Lưu trữ tập trung trên **Supabase PostgreSQL** với các bảng `profiles`, `projects`, `project_members`, `tasks`, `activities`.
  - Xác thực tài khoản qua **Supabase Auth**, bảo vệ dữ liệu bằng **Row-Level Security (RLS)** ở tầng database.
  - Tự động đồng bộ Realtime giữa mọi thành viên và thiết bị ngay khi có thành viên mới đăng ký hoặc công việc thay đổi.
- **Giao diện Sáng / Tối (Light & Dark Mode)** + phím tắt tiện lợi (`Ctrl+K` tìm kiếm, `N` tạo việc mới, `Esc` đóng hộp thoại).

## Công nghệ sử dụng

- **React 19** + **TypeScript**
- **Vite 6**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **@dnd-kit/core** & **@dnd-kit/sortable** (kéo thả Kanban)
- **Lucide React** (hệ thống icon)

## Cấu trúc thư mục

```text
quanlycongviec/
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── components/
    │   ├── CalendarView.tsx
    │   ├── DashboardView.tsx
    │   ├── FilterBar.tsx
    │   ├── Header.tsx
    │   ├── KanbanCard.tsx
    │   ├── KanbanView.tsx
    │   ├── ListView.tsx
    │   ├── ProjectModal.tsx
    │   ├── Sidebar.tsx
    │   ├── TaskModal.tsx
    │   └── ToastContainer.tsx
    ├── context/
    │   └── AppContext.tsx
    ├── data/
    │   └── seedData.ts
    ├── types/
    │   └── task.ts
    ├── utils/
    │   └── helpers.ts
    ├── App.tsx
    ├── index.css
    └── main.tsx
```

## Hướng dẫn chạy ứng dụng

Mở terminal tại thư mục `quanlycongviec` và chạy:

```bash
npm install
npm run dev
```

Build bản production:

```bash
npm run build
```
