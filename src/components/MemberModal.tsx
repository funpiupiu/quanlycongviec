import React, { useState } from 'react';
import { Lock, Mail, Shield, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AccessRole, Member } from '../types/task';
import { ACCESS_ROLE_META, getInitials, PROJECT_COLORS } from '../utils/helpers';
import { canDeleteMember, getAssignableRoles } from '../utils/permissions';

interface MemberModalProps {
  member?: Member | null;
  onClose: () => void;
}

const ROLE_SUGGESTIONS = [
  'Trưởng nhóm',
  'Lập trình viên',
  'Thiết kế UI/UX',
  'Marketing',
  'QA / Kiểm thử',
  'Vận hành',
];

export function MemberModal({ member, onClose }: MemberModalProps) {
  const { currentUser, addMember, updateMember, deleteMember, tasks } = useApp();
  const isEditing = Boolean(member);

  const assignableRoles = getAssignableRoles(currentUser);
  const defaultRole: AccessRole =
    member?.accessRole ??
    (assignableRoles.includes('member') ? 'member' : assignableRoles[0] ?? 'member');

  const [name, setName] = useState(member?.name ?? '');
  const [role, setRole] = useState(member?.role ?? 'Thành viên');
  const [accessRole, setAccessRole] = useState<AccessRole>(defaultRole);
  const [email, setEmail] = useState(member?.email ?? '');
  const [password, setPassword] = useState('');
  const [color, setColor] = useState(member?.color ?? PROJECT_COLORS[0]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const assignedCount = member
    ? tasks.filter((t) => t.assigneeId === member.id).length
    : 0;

  const previewInitials = getInitials(name || 'TV');
  const allowDelete = Boolean(member && canDeleteMember(currentUser, member));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    if (member) {
      updateMember(member.id, {
        name: trimmedName,
        role: role.trim() || 'Thành viên',
        accessRole,
        email: email.trim(),
        password: password.trim() || undefined,
        color,
      });
    } else {
      addMember({
        name: trimmedName,
        role: role.trim() || 'Thành viên',
        accessRole,
        email: email.trim(),
        password: password.trim() || '123456',
        color,
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!member) return;
    deleteMember(member.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Chỉnh sửa thành viên' : 'Thêm thành viên mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Live Avatar Preview */}
          <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-bold text-white shadow-sm"
              style={{ backgroundColor: color }}
            >
              {previewInitials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {name.trim() || 'Tên thành viên'}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${ACCESS_ROLE_META[accessRole].badgeClass}`}
                >
                  {ACCESS_ROLE_META[accessRole].label}
                </span>
                <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {role.trim() || 'Thành viên'}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Họ và tên *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Nguyễn Minh Anh"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Shield className="h-3.5 w-3.5 text-indigo-500" />
              Cấp độ phân quyền
            </label>
            <select
              value={accessRole}
              disabled={assignableRoles.length === 0}
              onChange={(e) => setAccessRole(e.target.value as AccessRole)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {(assignableRoles.length > 0 ? assignableRoles : [accessRole]).map((r) => (
                <option key={r} value={r}>
                  {ACCESS_ROLE_META[r].label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-400">
              {ACCESS_ROLE_META[accessRole].description}
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Vai trò / Chức vụ
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Ví dụ: Lập trình viên"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ROLE_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setRole(suggestion)}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    role === suggestion
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                Email đăng nhập
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@qlcv.vn"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                {isEditing ? 'Mật khẩu mới' : 'Mật khẩu'}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEditing ? 'Để trống nếu giữ nguyên' : 'Mặc định: 123456'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Màu đại diện
            </label>
            <div className="flex flex-wrap gap-2.5">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    color === c
                      ? 'scale-110 ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Chọn màu ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {allowDelete ? (
              confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {assignedCount > 0
                      ? `Bỏ giao ${assignedCount} việc & xóa?`
                      : 'Xác nhận xóa?'}
                  </span>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Xóa
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {isEditing ? 'Lưu thay đổi' : 'Thêm thành viên'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
