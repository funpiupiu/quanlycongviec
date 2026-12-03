import type { AppData } from '../types/task';
import { addDays, toISODate } from '../utils/helpers';

export function createSeedData(): AppData {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();

  const members = [
    {
      id: 'mem_1',
      name: 'Minh Anh',
      role: 'Trưởng nhóm',
      initials: 'MA',
      color: '#6366f1',
    },
    {
      id: 'mem_2',
      name: 'Quốc Bảo',
      role: 'Lập trình viên',
      initials: 'QB',
      color: '#10b981',
    },
    {
      id: 'mem_3',
      name: 'Thảo Nguyên',
      role: 'Thiết kế UI/UX',
      initials: 'TN',
      color: '#ec4899',
    },
    {
      id: 'mem_4',
      name: 'Hoàng Nam',
      role: 'Marketing & Nội dung',
      initials: 'HN',
      color: '#f59e0b',
    },
  ];

  const projects = [
    {
      id: 'proj_webapp',
      name: 'Phát triển Web App',
      description: 'Xây dựng nền tảng quản lý công việc thế hệ mới với React & TypeScript',
      color: '#6366f1',
      createdAt: hoursAgo(240),
    },
    {
      id: 'proj_marketing',
      name: 'Marketing & Tăng trưởng',
      description: 'Chiến dịch ra mắt sản phẩm, nội dung truyền thông và SEO',
      color: '#10b981',
      createdAt: hoursAgo(190),
    },
    {
      id: 'proj_ops',
      name: 'Vận hành & Cá nhân',
      description: 'Quy trình nội bộ, họp định kỳ và tối ưu hiệu suất làm việc',
      color: '#f59e0b',
      createdAt: hoursAgo(120),
    },
  ];

  const tasks = [
    {
      id: 'task_1',
      title: 'Thiết kế hệ thống Design System & Dark Mode',
      description:
        'Hoàn thiện bảng màu chuẩn, typography và các component nút bấm, thẻ, modal hỗ trợ cả chế độ sáng và tối.',
      status: 'done' as const,
      priority: 'high' as const,
      projectId: 'proj_webapp',
      assigneeId: 'mem_3',
      dueDate: toISODate(addDays(now, -3)),
      estimatedHours: 8,
      tags: ['UI/UX', 'Frontend'],
      subtasks: [
        { id: 'sub_1_1', title: 'Chốt bảng màu Tailwind v4', completed: true },
        { id: 'sub_1_2', title: 'Thiết kế component Card & Badge', completed: true },
        { id: 'sub_1_3', title: 'Kiểm tra độ tương phản Dark Mode', completed: true },
      ],
      comments: [
        {
          id: 'cmt_1_1',
          authorId: 'mem_1',
          content: 'Giao diện mới nhìn rất gọn và hiện đại, đã duyệt!',
          createdAt: hoursAgo(28),
        },
      ],
      order: 0,
      createdAt: hoursAgo(96),
      updatedAt: hoursAgo(24),
    },
    {
      id: 'task_2',
      title: 'Xây dựng bảng Kanban kéo thả với @dnd-kit',
      description:
        'Triển khai kéo thả mượt mà giữa 4 trạng thái công việc, hỗ trợ cả bàn phím và menu chuyển nhanh trên di động.',
      status: 'in_progress' as const,
      priority: 'urgent' as const,
      projectId: 'proj_webapp',
      assigneeId: 'mem_2',
      dueDate: toISODate(addDays(now, 0)),
      estimatedHours: 6,
      tags: ['Frontend', 'Tối ưu'],
      subtasks: [
        { id: 'sub_2_1', title: 'Cấu hình DndContext và PointerSensor', completed: true },
        { id: 'sub_2_2', title: 'Thêm DragOverlay khi kéo thẻ', completed: true },
        { id: 'sub_2_3', title: 'Kiểm thử thả thẻ vào cột trống', completed: false },
      ],
      comments: [
        {
          id: 'cmt_2_1',
          authorId: 'mem_2',
          content: 'Đã xong phần kéo thả cơ bản, đang tinh chỉnh animation.',
          createdAt: hoursAgo(5),
        },
      ],
      order: 0,
      createdAt: hoursAgo(72),
      updatedAt: hoursAgo(5),
    },
    {
      id: 'task_3',
      title: 'Tối ưu tốc độ tải trang và bundle Vite',
      description:
        'Phân tích kích thước bundle, tách chunk hợp lý và đảm bảo điểm Lighthouse Performance trên 95.',
      status: 'todo' as const,
      priority: 'medium' as const,
      projectId: 'proj_webapp',
      assigneeId: 'mem_2',
      dueDate: toISODate(addDays(now, 4)),
      estimatedHours: 4,
      tags: ['Frontend', 'Tối ưu'],
      subtasks: [
        { id: 'sub_3_1', title: 'Kiểm tra kích thước bundle production', completed: false },
        { id: 'sub_3_2', title: 'Lazy load các modal ít dùng', completed: false },
      ],
      comments: [],
      order: 0,
      createdAt: hoursAgo(48),
      updatedAt: hoursAgo(48),
    },
    {
      id: 'task_4',
      title: 'Viết tài liệu API đồng bộ dữ liệu Backend',
      description:
        'Chuẩn hóa schema JSON cho Task, Project và cơ chế Export/Import sao lưu dữ liệu an toàn.',
      status: 'review' as const,
      priority: 'high' as const,
      projectId: 'proj_webapp',
      assigneeId: 'mem_1',
      dueDate: toISODate(addDays(now, 1)),
      estimatedHours: 5,
      tags: ['Backend', 'Tài liệu'],
      subtasks: [
        { id: 'sub_4_1', title: 'Mô tả cấu trúc JSON Backup', completed: true },
        { id: 'sub_4_2', title: 'Rà soát validate khi Import file', completed: false },
      ],
      comments: [
        {
          id: 'cmt_4_1',
          authorId: 'mem_3',
          content: 'Mình đã xem qua phần schema, rất rõ ràng.',
          createdAt: hoursAgo(10),
        },
      ],
      order: 0,
      createdAt: hoursAgo(60),
      updatedAt: hoursAgo(10),
    },
    {
      id: 'task_5',
      title: 'Sửa lỗi hiển thị bộ lọc trên màn hình Mobile',
      description:
        'Thanh FilterBar bị tràn ngang trên màn hình dưới 390px, cần chuyển sang cuộn ngang hoặc bọc dòng gọn gàng.',
      status: 'in_progress' as const,
      priority: 'high' as const,
      projectId: 'proj_webapp',
      assigneeId: 'mem_3',
      dueDate: toISODate(addDays(now, -1)), // Overdue!
      estimatedHours: 2,
      tags: ['UI/UX', 'Khẩn cấp'],
      subtasks: [
        { id: 'sub_5_1', title: 'Kiểm tra trên iPhone SE & Android', completed: true },
        { id: 'sub_5_2', title: 'Cập nhật flex-wrap cho FilterBar', completed: false },
      ],
      comments: [],
      order: 1,
      createdAt: hoursAgo(50),
      updatedAt: hoursAgo(12),
    },
    {
      id: 'task_6',
      title: 'Lên kế hoạch nội dung ra mắt sản phẩm Q4',
      description:
        'Xây dựng chuỗi bài viết giới thiệu tính năng Kanban, Dashboard và Lịch biểu trên Facebook, LinkedIn và Blog.',
      status: 'in_progress' as const,
      priority: 'high' as const,
      projectId: 'proj_marketing',
      assigneeId: 'mem_4',
      dueDate: toISODate(addDays(now, 2)),
      estimatedHours: 10,
      tags: ['Nội dung'],
      subtasks: [
        { id: 'sub_6_1', title: 'Viết bài thông báo ra mắt', completed: true },
        { id: 'sub_6_2', title: 'Chuẩn bị ảnh chụp màn hình sản phẩm', completed: false },
        { id: 'sub_6_3', title: 'Lên lịch đăng bài tuần đầu tiên', completed: false },
      ],
      comments: [],
      order: 2,
      createdAt: hoursAgo(65),
      updatedAt: hoursAgo(14),
    },
    {
      id: 'task_7',
      title: 'Thiết kế banner quảng cáo & Landing Page',
      description:
        'Tạo bộ banner kích thước chuẩn cho chiến dịch Social Media và cập nhật hero section trang chủ.',
      status: 'review' as const,
      priority: 'medium' as const,
      projectId: 'proj_marketing',
      assigneeId: 'mem_3',
      dueDate: toISODate(addDays(now, 3)),
      estimatedHours: 6,
      tags: ['UI/UX', 'Nội dung'],
      subtasks: [
        { id: 'sub_7_1', title: 'Banner vuông 1080x1080', completed: true },
        { id: 'sub_7_2', title: 'Banner ngang 1200x628', completed: true },
      ],
      comments: [],
      order: 1,
      createdAt: hoursAgo(40),
      updatedAt: hoursAgo(8),
    },
    {
      id: 'task_8',
      title: 'Nghiên cứu từ khóa SEO ngành Quản lý dự án',
      description:
        'Tổng hợp danh sách 30 từ khóa tiềm năng về quản lý công việc, kanban board tiếng Việt.',
      status: 'done' as const,
      priority: 'low' as const,
      projectId: 'proj_marketing',
      assigneeId: 'mem_4',
      dueDate: toISODate(addDays(now, -5)),
      estimatedHours: 4,
      tags: ['Nội dung', 'Tài liệu'],
      subtasks: [],
      comments: [],
      order: 1,
      createdAt: hoursAgo(110),
      updatedAt: hoursAgo(48),
    },
    {
      id: 'task_9',
      title: 'Họp Sprint Review & Lập kế hoạch tuần mới',
      description:
        'Tổng kết tiến độ các hạng mục tuần qua, tháo gỡ vướng mắc kỹ thuật và phân bổ công việc tuần tới.',
      status: 'todo' as const,
      priority: 'urgent' as const,
      projectId: 'proj_ops',
      assigneeId: 'mem_1',
      dueDate: toISODate(addDays(now, 0)),
      estimatedHours: 1.5,
      tags: ['Họp', 'Khẩn cấp'],
      subtasks: [
        { id: 'sub_9_1', title: 'Tổng hợp báo cáo Dashboard', completed: true },
        { id: 'sub_9_2', title: 'Gửi link họp cho cả nhóm', completed: false },
      ],
      comments: [],
      order: 1,
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(2),
    },
    {
      id: 'task_10',
      title: 'Cập nhật quy trình Onboarding nhân sự mới',
      description:
        'Bổ sung hướng dẫn sử dụng QLCV Pro, quy ước đặt tên nhánh Git và tài liệu văn hóa đội ngũ.',
      status: 'todo' as const,
      priority: 'low' as const,
      projectId: 'proj_ops',
      assigneeId: 'mem_1',
      dueDate: toISODate(addDays(now, 7)),
      estimatedHours: 3,
      tags: ['Tài liệu'],
      subtasks: [],
      comments: [],
      order: 2,
      createdAt: hoursAgo(30),
      updatedAt: hoursAgo(30),
    },
    {
      id: 'task_11',
      title: 'Gia hạn tên miền và chứng chỉ SSL hệ thống',
      description:
        'Kiểm tra hóa đơn gia hạn tên miền chính và cấu hình tự động gia hạn chứng chỉ bảo mật.',
      status: 'todo' as const,
      priority: 'high' as const,
      projectId: 'proj_ops',
      assigneeId: 'mem_2',
      dueDate: toISODate(addDays(now, -2)), // Overdue!
      estimatedHours: 1,
      tags: ['Vận hành', 'Khẩn cấp'],
      subtasks: [],
      comments: [],
      order: 3,
      createdAt: hoursAgo(80),
      updatedAt: hoursAgo(75),
    },
  ];

  const activities = [
    {
      id: 'act_1',
      actorId: 'mem_2',
      action: 'đã cập nhật tiến độ',
      targetTitle: 'Xây dựng bảng Kanban kéo thả với @dnd-kit',
      timestamp: hoursAgo(5),
    },
    {
      id: 'act_2',
      actorId: 'mem_3',
      action: 'đã chuyển sang Chờ duyệt',
      targetTitle: 'Thiết kế banner quảng cáo & Landing Page',
      timestamp: hoursAgo(8),
    },
    {
      id: 'act_3',
      actorId: 'mem_1',
      action: 'đã thêm bình luận vào',
      targetTitle: 'Thiết kế hệ thống Design System & Dark Mode',
      timestamp: hoursAgo(28),
    },
    {
      id: 'act_4',
      actorId: 'mem_4',
      action: 'đã hoàn thành',
      targetTitle: 'Nghiên cứu từ khóa SEO ngành Quản lý dự án',
      timestamp: hoursAgo(48),
    },
  ];

  return {
    projects,
    tasks,
    members,
    activities,
  };
}
