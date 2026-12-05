import { useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { AIAssistantModal } from './components/AIAssistantModal';
import { CalendarView } from './components/CalendarView';
import { CommandPalette } from './components/CommandPalette';
import { DailyReviewModal } from './components/DailyReviewModal';
import { DashboardView } from './components/DashboardView';
import { EisenhowerView } from './components/EisenhowerView';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { KanbanView } from './components/KanbanView';
import { ListView } from './components/ListView';
import { MemberModal } from './components/MemberModal';
import { MembersView } from './components/MembersView';
import { MyDayView } from './components/MyDayView';
import { PomodoroModal } from './components/PomodoroModal';
import { ProfileModal } from './components/ProfileModal';
import { ProjectModal } from './components/ProjectModal';
import { QuickReportModal } from './components/QuickReportModal';
import { Sidebar } from './components/Sidebar';
import { TaskModal } from './components/TaskModal';
import { TimelineView } from './components/TimelineView';
import { ToastContainer } from './components/ToastContainer';
import { ZenFocusModal } from './components/ZenFocusModal';
import { AppProvider, useApp } from './context/AppContext';
import { PomodoroProvider, usePomodoro } from './context/PomodoroContext';
import type { Member, Project, Task, TaskPriority, TaskStatus } from './types/task';
import { canCreateTask, canUseAI } from './utils/permissions';

interface TaskModalState {
  open: boolean;
  task?: Task | null;
  initialStatus?: TaskStatus;
  initialPriority?: TaskPriority;
  initialStartDate?: string | null;
  initialDueDate?: string | null;
}

interface ProjectModalState {
  open: boolean;
  project?: Project | null;
}

interface MemberModalState {
  open: boolean;
  member?: Member | null;
}

function WorkspaceShell() {
  const { activeView, tasks, currentUser, authLoading } = useApp();
  const {
    isOpen: pomodoroOpen,
    closeModal: closePomodoro,
    isZenMode,
    closeZenMode,
  } = usePomodoro();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [taskModal, setTaskModal] = useState<TaskModalState>({ open: false });
  const [projectModal, setProjectModal] = useState<ProjectModalState>({ open: false });
  const [memberModal, setMemberModal] = useState<MemberModalState>({ open: false });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [dailyReviewOpen, setDailyReviewOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);

  // Sync live task if modal is open and comments/subtasks/timer change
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
        if (currentUser) {
          setCommandPaletteOpen((prev) => !prev);
        }
        return;
      }

      if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
        setProfileModalOpen(false);
        setReportModalOpen(false);
        setDailyReviewOpen(false);
        setAiModalOpen(false);
        closePomodoro();
        closeZenMode();
        setTaskModal({ open: false });
        setProjectModal({ open: false });
        setMemberModal({ open: false });
        setSidebarOpen(false);
        return;
      }

      if (
        !isTyping &&
        currentUser &&
        canCreateTask(currentUser) &&
        e.key.toLowerCase() === 'n' &&
        !taskModal.open &&
        !projectModal.open &&
        !memberModal.open &&
        !commandPaletteOpen &&
        !profileModalOpen &&
        !reportModalOpen &&
        !dailyReviewOpen &&
        !aiModalOpen &&
        !pomodoroOpen &&
        !isZenMode
      ) {
        e.preventDefault();
        setTaskModal({ open: true, task: null, initialStatus: 'todo' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentUser,
    taskModal.open,
    projectModal.open,
    memberModal.open,
    commandPaletteOpen,
    profileModalOpen,
    reportModalOpen,
    dailyReviewOpen,
    aiModalOpen,
    pomodoroOpen,
    isZenMode,
    closePomodoro,
    closeZenMode,
  ]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
        <p className="text-sm font-medium">QLCV Pro — Đang kết nối cơ sở dữ liệu...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthScreen />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onCreateProject={() => setProjectModal({ open: true, project: null })}
        onEditProject={(project) => setProjectModal({ open: true, project })}
        onOpenProfile={() => setProfileModalOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          onOpenSidebar={() => setSidebarOpen(true)}
          onCreateTask={() =>
            setTaskModal({ open: true, task: null, initialStatus: 'todo' })
          }
          onEditProject={(project) => setProjectModal({ open: true, project })}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenReport={() => setReportModalOpen(true)}
          onOpenAI={() => setAiModalOpen(true)}
          onSelectTask={(task) => setTaskModal({ open: true, task })}
        />

        {activeView !== 'today' &&
          activeView !== 'dashboard' &&
          activeView !== 'members' && <FilterBar />}

        <main className="flex-1 overflow-y-auto">
          {activeView === 'today' && (
            <MyDayView
              onSelectTask={(task) => setTaskModal({ open: true, task })}
              onOpenReport={() => setReportModalOpen(true)}
              onOpenDailyReview={() => setDailyReviewOpen(true)}
            />
          )}
          {activeView === 'dashboard' && (
            <DashboardView
              onSelectTask={(task) => setTaskModal({ open: true, task })}
              onOpenReport={() => setReportModalOpen(true)}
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
          {activeView === 'eisenhower' && (
            <EisenhowerView
              onSelectTask={(task) => setTaskModal({ open: true, task })}
              onCreateTaskInPriority={(priority, dueDate) =>
                setTaskModal({
                  open: true,
                  task: null,
                  initialStatus: 'todo',
                  initialPriority: priority,
                  initialDueDate: dueDate,
                })
              }
            />
          )}
          {activeView === 'timeline' && (
            <TimelineView onSelectTask={(task) => setTaskModal({ open: true, task })} />
          )}
          {activeView === 'calendar' && (
            <CalendarView
              onSelectTask={(task) => setTaskModal({ open: true, task })}
              onCreateTaskOnDate={(isoDate) =>
                setTaskModal({
                  open: true,
                  task: null,
                  initialStatus: 'todo',
                  initialStartDate: isoDate,
                  initialDueDate: isoDate,
                })
              }
            />
          )}
          {activeView === 'members' && (
            <MembersView
              onEditMember={(member) => setMemberModal({ open: true, member })}
              onSelectTask={(task) => setTaskModal({ open: true, task })}
            />
          )}
        </main>
      </div>

      {commandPaletteOpen && (
        <CommandPalette
          onClose={() => setCommandPaletteOpen(false)}
          onSelectTask={(task) => setTaskModal({ open: true, task })}
          onCreateTask={() =>
            setTaskModal({ open: true, task: null, initialStatus: 'todo' })
          }
          onOpenProfile={() => setProfileModalOpen(true)}
          onOpenReport={() => setReportModalOpen(true)}
          onOpenDailyReview={() => setDailyReviewOpen(true)}
          onOpenAI={() => setAiModalOpen(true)}
        />
      )}

      {aiModalOpen && canUseAI(currentUser) && (
        <AIAssistantModal onClose={() => setAiModalOpen(false)} />
      )}

      {dailyReviewOpen && (
        <DailyReviewModal
          onClose={() => setDailyReviewOpen(false)}
          onSelectTask={(task) => setTaskModal({ open: true, task })}
        />
      )}

      {reportModalOpen && (
        <QuickReportModal onClose={() => setReportModalOpen(false)} />
      )}

      {profileModalOpen && (
        <ProfileModal onClose={() => setProfileModalOpen(false)} />
      )}

      {taskModal.open && (
        <TaskModal
          task={activeModalTask}
          initialStatus={taskModal.initialStatus}
          initialPriority={taskModal.initialPriority}
          initialStartDate={taskModal.initialStartDate}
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

      {memberModal.open && (
        <MemberModal
          member={memberModal.member}
          onClose={() => setMemberModal({ open: false })}
        />
      )}

      <PomodoroModal />
      <ZenFocusModal />
      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <PomodoroProvider>
        <WorkspaceShell />
      </PomodoroProvider>
    </AppProvider>
  );
}

export default App;
