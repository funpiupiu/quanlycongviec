import type { AccessRole, Member, Project, Task } from '../types/task';

export function isAdmin(user: Member | null): boolean {
  return user?.accessRole === 'admin';
}

export function canUseAI(user: Member | null): boolean {
  return Boolean(user && (isAdmin(user) || user.canUseAI));
}

export function canManageAIAccess(user: Member | null): boolean {
  return isAdmin(user);
}

export function isProjectOwner(user: Member | null, project?: Project | null): boolean {
  return Boolean(user && project && project.ownerId === user.id);
}

export function isProjectAdmin(user: Member | null, project?: Project | null): boolean {
  return isAdmin(user) || isProjectOwner(user, project);
}

// Workspace-level project creation
export function canCreateProject(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin' || user.accessRole === 'manager';
}

// Backwards-compatible alias for creating projects
export function canManageProjects(user: Member | null): boolean {
  return canCreateProject(user);
}

export function canEditProject(user: Member | null, project?: Project | null): boolean {
  return isProjectAdmin(user, project);
}

export function canDeleteProject(user: Member | null, project?: Project | null): boolean {
  return isProjectAdmin(user, project);
}

export function canDeleteProjects(user: Member | null, project?: Project | null): boolean {
  return isProjectAdmin(user, project);
}

export function canManageProjectMembers(
  user: Member | null,
  project?: Project | null
): boolean {
  return isProjectAdmin(user, project);
}

export function canTransferProjectOwner(user: Member | null): boolean {
  return isAdmin(user);
}

// Workspace-level member management
export function canManageMembers(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin' || user.accessRole === 'manager';
}

export function canManageRoles(user: Member | null): boolean {
  return isAdmin(user);
}

export function canExportData(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole === 'admin' || user.accessRole === 'manager';
}

export function canImportOrResetData(user: Member | null): boolean {
  return isAdmin(user);
}

// Task-level permissions (project-scoped)
export function canCreateTask(user: Member | null): boolean {
  if (!user) return false;
  return user.accessRole !== 'viewer';
}

export function canCreateTaskInProject(
  user: Member | null,
  project?: Project | null
): boolean {
  if (!user || user.accessRole === 'viewer') return false;
  if (isProjectAdmin(user, project)) return true;
  if (project) return project.memberIds.includes(user.id);
  return true;
}

export function canAssignTaskInProject(
  user: Member | null,
  project?: Project | null
): boolean {
  return isProjectAdmin(user, project);
}

export function canAssignAnyMember(
  user: Member | null,
  project?: Project | null
): boolean {
  if (project) return isProjectAdmin(user, project);
  return isAdmin(user);
}

export function canEditTask(
  user: Member | null,
  task: Task,
  project?: Project | null
): boolean {
  if (!user || user.accessRole === 'viewer') return false;
  if (isProjectAdmin(user, project)) return true;
  return task.assigneeId === user.id;
}

export function canDeleteTask(
  user: Member | null,
  task: Task,
  project?: Project | null
): boolean {
  if (!user || user.accessRole === 'viewer') return false;
  if (isProjectAdmin(user, project)) return true;
  return task.assigneeId === user.id && task.createdById === user.id;
}

export function canMoveTask(
  user: Member | null,
  task: Task,
  project?: Project | null
): boolean {
  return canEditTask(user, task, project);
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
  if (user.accessRole === 'admin') return ['manager', 'member', 'viewer'];
  if (user.accessRole === 'manager') return ['member', 'viewer'];
  return [];
}
