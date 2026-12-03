import React, { useState } from 'react';
import { CheckSquare, Crown, Square, Trash2, Users, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Project } from '../types/task';
import { ACCESS_ROLE_META, PROJECT_COLORS } from '../utils/helpers';
import {
  canDeleteProject,
  canManageProjectMembers,
  canTransferProjectOwner,
} from '../utils/permissions';

interface ProjectModalProps {
  project?: Project | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const {
    addProject,
    updateProject,
    deleteProject,
    projects,
    members,
    currentUser,
  } = useApp();
  const isEditing = Boolean(project);

  const initialOwnerId = project?.ownerId ?? currentUser?.id ?? members[0]?.id ?? 'mem_1';
  const initialMemberIds = project?.memberIds
    ? Array.from(new Set([initialOwnerId, ...project.memberIds]))
    : Array.from(new Set([initialOwnerId, ...members.map((m) => m.id)]));

  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [color, setColor] = useState(project?.color ?? PROJECT_COLORS[0]);
  const [ownerId, setOwnerId] = useState(initialOwnerId);
  const [memberIds, setMemberIds] = useState<string[]>(initialMemberIds);

  const allowTransferOwner = canTransferProjectOwner(currentUser);
  const allowManageMembers = !isEditing || canManageProjectMembers(currentUser, project);
  const allowDelete = Boolean(project && canDeleteProject(currentUser, project));

  const ownerMember = members.find((m) => m.id === ownerId);

  const handleToggleMember = (memberId: string) => {
    if (memberId === ownerId) return; // Owner cannot be removed
    setMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleSelectAllMembers = () => {
    setMemberIds(members.map((m) => m.id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const finalMembers = Array.from(new Set([ownerId, ...memberIds]));

    if (project) {
      updateProject(project.id, {
        name: trimmedName,
        description: description.trim(),
        color,
        ownerId: allowTransferOwner ? ownerId : project.ownerId,
        memberIds: finalMembers,
      });
    } else {
      addProject({
        name: trimmedName,
        description: description.trim(),
        color,
        ownerId: allowTransferOwner ? ownerId : currentUser?.id,
        memberIds: finalMembers,
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!project) return;
    if (projects.length <= 1) {
      window.alert('Cần giữ lại ít nhất 1 dự án.');
      return;
    }
    if (
      window.confirm(
        `Xóa dự án "${project.name}"? Các công việc thuộc dự án này sẽ được chuyển sang dự án khác.`
      )
    ) {
      deleteProject(project.id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Quản lý dự án & Thành viên' : 'Tạo dự án mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tên dự án *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Phát triển Mobile App"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mô tả ngắn
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mục tiêu hoặc phạm vi của dự án..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {/* Project Owner */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Crown className="h-3.5 w-3.5 text-amber-500" />
              Chủ dự án
            </label>
            {allowTransferOwner ? (
              <select
                value={ownerId}
                onChange={(e) => {
                  const nextOwner = e.target.value;
                  setOwnerId(nextOwner);
                  setMemberIds((prev) => Array.from(new Set([nextOwner, ...prev])));
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({ACCESS_ROLE_META[m.accessRole].label})
                  </option>
                ))}
              </select>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                <Crown className="h-3.5 w-3.5" />
                <span>Chủ dự án: {ownerMember?.name ?? 'Không rõ'}</span>
              </div>
            )}
          </div>

          {/* Project Members */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-indigo-500" />
                Thành viên tham gia dự án ({memberIds.length}/{members.length})
              </label>
              {allowManageMembers && (
                <button
                  type="button"
                  onClick={handleSelectAllMembers}
                  className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Chọn tất cả
                </button>
              )}
            </div>
            <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
              {members.map((m) => {
                const isOwner = m.id === ownerId;
                const isChecked = isOwner || memberIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!allowManageMembers || isOwner}
                    onClick={() => handleToggleMember(m.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isChecked
                        ? 'bg-white shadow-2xs dark:bg-slate-900'
                        : 'opacity-65 hover:bg-white/60 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {isChecked ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-indigo-600" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: m.color }}
                      >
                        {m.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-800 dark:text-slate-100">
                          {m.name}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">{m.role}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {isOwner && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          <Crown className="h-2.5 w-2.5" />
                          Chủ dự án
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${ACCESS_ROLE_META[m.accessRole].badgeClass}`}
                      >
                        {ACCESS_ROLE_META[m.accessRole].shortLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Màu nhận diện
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
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Xóa dự án
              </button>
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
                {isEditing ? 'Lưu thay đổi' : 'Tạo dự án'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
