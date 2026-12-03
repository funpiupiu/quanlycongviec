import { useEffect, useRef, useState } from 'react';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { KanbanView } from './components/KanbanView';
import { ListView } from './components/ListView';
import { ProjectModal } from './components/ProjectModal';
import { Sidebar } from './components/Sidebar';
import { TaskModal } from './components/TaskModal';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './context/AppContext';
import type { Project, Task, TaskStatus } from './types/task';

interface TaskModalState {
  open: boolean;
  task?: Task | null;
  initialStatus?: TaskStatus;
  initialDueDate?: string | null;
}

interface ProjectModalState {
  open: boolean;
  project?: Project | null;
}

function WorkspaceShell() {
  const { activeView, tasks } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [taskModal, setTaskModal] = useState<TaskModalState>({ open: false });
  const [projectModal, setProjectModal] = useState<ProjectModalState>({ open: false });
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Sync live task if modal is open and comments/subtasks change
  const activeModalTask = taskModal.task
    ? (tasks.find((t) => t.id === taskModal.task?.id) ?? taskModal.task)
    : null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        setTaskModal({ open: false });
        setProjectModal({ open: false });
        setSidebarOpen(false);
        return;
      }

      if (!isTyping && e.key.toLowerCase() === 'n' && !taskModal.open && !projectModal.open) {
        e.preventDefault();
        setTaskModal({ open: true, task: null, initialStatus: 'todo' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [taskModal.open, projectModal.open]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onCreateProject={() => setProjectModal({ open: true, project: null })}
        onEditProject={(project) => setProjectModal({ open: true, project })}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          onOpenSidebar={() => setSidebarOpen(true)}
          onCreateTask={() =>
            setTaskModal({ open: true, task: null, initialStatus: 'todo' })
          }
          searchInputRef={searchInputRef}
        />

        {activeView !== 'dashboard' && <FilterBar />}

        <main className="flex-1 overflow-y-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              onSelectTask={(task) => setTaskModal({ open: true, task })}
            />
          )}
          {activeView === 'kanban' && (
            <KanbanView
              onSelectTask={(task) => setTaskModal({ open: true, task })}
              onCreateTaskInStatus={(status) =>
                setTaskModal({ open: true, task: null, initialStatus: status })
              }
            />
          )}
          {activeView === 'list' && (
            <ListView onSelectTask={(task) => setTaskModal({ open: true, task })} />
          )}
          {activeView === 'calendar' && (
            <CalendarView
              onSelectTask={(task) => setTaskModal({ open: true, task })}
              onCreateTaskOnDate={(isoDate) =>
                setTaskModal({
                  open: true,
                  task: null,
                  initialStatus: 'todo',
                  initialDueDate: isoDate,
                })
              }
            />
          )}
        </main>
      </div>

      {taskModal.open && (
        <TaskModal
          task={activeModalTask}
          initialStatus={taskModal.initialStatus}
          initialDueDate={taskModal.initialDueDate}
          onClose={() => setTaskModal({ open: false })}
        />
      )}

      {projectModal.open && (
        <ProjectModal
          project={projectModal.project}
          onClose={() => setProjectModal({ open: false })}
        />
      )}

      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  );
}

export default App;
