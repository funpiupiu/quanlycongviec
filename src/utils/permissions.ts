import type { AccessRole, Member, Task } from '../types/task';

export function canManageProjects(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin' || user.accessRole === 'manager';
}

export function canDeleteProjects(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin';
}

export function canManageMembers(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin' || user.accessRole === 'manager';
}

export function canManageRoles(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin';
}

export function canExportData(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin' || user.accessRole === 'manager';
}

export function canImportOrResetData(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin';
}

export function canCreateTask(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole !== 'viewer';
}

export function canAssignAnyMember(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin' || user.accessRole === 'manager';
}

export function canEditTask(user: Member | null, task: Task): boolean {
  if (!user) return false;
  if (user.accessRole === 'admin' || user.accessRole === 'manager') return true;
  if (user.accessRole === 'member') {
    return task.assigneeId === user.id || task.createdById === user.id;
  }
  return false;
}

export function canDeleteTask(user: Member | null, task: Task): boolean {
  if (!user) return false;
  if (user.accessRole === 'admin' || user.accessRole === 'manager') return true;
  if (user.accessRole === 'member') {
    return task.createdById === user.id;
  }
  return false;
}

export function canMoveTask(user: Member | null, task: Task): boolean {
  return canEditTask(user, task);
}

export function canComment(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole !== 'viewer';
}

export function canEditMember(user: Member | null, target: Member): boolean {
  if (!user) return false;
  if (user.accessRole === 'admin') return true;
  if (user.accessRole === 'manager') {
    return target.accessRole === 'member' || target.accessRole === 'viewer';
  }
  return false;
}

export function canDeleteMember(user: Member | null, target: Member): boolean {
  if (!user || user.id === target.id) return false;
  if (user.accessRole === 'admin') return true;
  if (user.accessRole === 'manager') {
    return target.accessRole === 'member' || target.accessRole === 'viewer';
  }
  return false;
}

export function getAssignableRoles(user: Member | null): AccessRole[] {
  if (!user) return [];
  if (user.accessRole === 'admin') return ['admin', 'manager', 'member', 'viewer'];
  if (user.accessRole === 'manager') return ['member', 'viewer'];
  return [];
}
