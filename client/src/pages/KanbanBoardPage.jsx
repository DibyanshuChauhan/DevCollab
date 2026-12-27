import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Calendar,
  AlertCircle,
  MoreVertical,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../services/api';
import { useSocket } from '../contexts/SocketContext';
import { useToast } from '../contexts/ToastContext';
import { TaskDetailModal } from '../components/modals/TaskDetailModal';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';

const COLUMNS = [
  { id: 'TODO', title: 'To Do', color: 'bg-slate-100 text-slate-700' },
  { id: 'IN_PROGRESS', title: 'In Progress', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  { id: 'IN_REVIEW', title: 'In Review', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'DONE', title: 'Done', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

const priorityBadges = {
  LOW: 'bg-slate-100 text-slate-600',
  MEDIUM: 'bg-blue-50 text-blue-700 border border-blue-200',
  HIGH: 'bg-amber-50 text-amber-700 border border-amber-200',
  URGENT: 'bg-rose-50 text-rose-700 border border-rose-200',
};

// Sortable Task Card Component
const TaskCard = ({ task, onClick }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task._id, data: { task } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer group select-none"
    >
      <div className="flex items-center justify-between mb-2">
        <span
          className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
            priorityBadges[task.priority] || 'bg-slate-100'
          }`}
        >
          {task.priority}
        </span>
        {task.dueDate && (
          <span className="text-[10px] text-slate-400 flex items-center space-x-1">
            <Calendar className="w-3 h-3" />
            <span>{new Date(task.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
          </span>
        )}
      </div>

      <h4 className="text-xs font-semibold text-slate-800 leading-snug group-hover:text-indigo-600 transition-colors">
        {task.title}
      </h4>

      {task.labels && task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {task.labels.map((l, i) => (
            <span
              key={i}
              className="text-[9px] px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded font-medium"
            >
              {l}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
        <div className="flex items-center space-x-1.5">
          {task.assigneeId ? (
            <div
              title={task.assigneeId.name}
              className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center border border-indigo-200"
            >
              {task.assigneeId.name.charAt(0).toUpperCase()}
            </div>
          ) : (
            <span className="text-[10px] text-slate-400 italic">Unassigned</span>
          )}
        </div>
        <span className="text-[10px] text-slate-300 font-mono">#{task._id?.slice(-4)}</span>
      </div>
    </div>
  );
};

// Column Droppable Container
const KanbanColumn = ({ column, tasks, onAddTask, onTaskClick }) => {
  const { setNodeRef } = useDroppable({ id: column.id });

  return (
    <div
      ref={setNodeRef}
      className="bg-slate-100/70 border border-slate-200/60 rounded-xl p-3 flex flex-col min-h-[600px] w-full"
    >
      <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200/50">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold text-slate-800">{column.title}</span>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-slate-200 text-slate-700 rounded-full">
            {tasks.length}
          </span>
        </div>
        <button
          onClick={() => onAddTask(column.id)}
          className="text-slate-400 hover:text-indigo-600 hover:bg-white p-1 rounded-md transition-colors"
          title={`Add task to ${column.title}`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2.5 flex-1 overflow-y-auto pr-0.5">
          {tasks.map((task) => (
            <TaskCard key={task._id} task={task} onClick={() => onTaskClick(task._id)} />
          ))}
          {tasks.length === 0 && (
            <div className="h-24 border border-dashed border-slate-300/80 rounded-lg flex items-center justify-center text-[11px] text-slate-400">
              Drop tasks here
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
};

export const KanbanBoardPage = () => {
  const { projectId } = useParams();
  const { socket, joinProject, leaveProject } = useSocket();
  const { toast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTask, setActiveTask] = useState(null);

  // Modals state
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [createColumnStatus, setCreateColumnStatus] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      const [tasksRes, projectRes, membersRes] = await Promise.all([
        api.get(`/projects/${projectId}/tasks`),
        api.get(`/projects/${projectId}`),
        api.get(`/projects/${projectId}/members`),
      ]);
      setTasks(tasksRes.data?.tasks || []);
      setProject(projectRes.data?.project);
      setMembers(membersRes.data?.members || []);
    } catch (err) {
      setError(err.message || 'Failed to load Kanban board');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    joinProject(projectId);
    return () => leaveProject(projectId);
  }, [projectId]);

  // Real-time socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handleTaskCreated = (newTask) => {
      setTasks((prev) => {
        if (prev.some((t) => t._id === newTask._id)) return prev;
        return [...prev, newTask];
      });
    };

    const handleTaskStatusUpdated = (data) => {
      setTasks((prev) =>
        prev.map((t) =>
          t._id === data.taskId ? { ...t, status: data.status, position: data.position } : t
        )
      );
    };

    const handleTaskUpdated = (updatedTask) => {
      setTasks((prev) =>
        prev.map((t) => (t._id === updatedTask._id ? updatedTask : t))
      );
    };

    const handleTaskDeleted = ({ taskId: deletedId }) => {
      setTasks((prev) => prev.filter((t) => t._id !== deletedId));
    };

    socket.on('task:created', handleTaskCreated);
    socket.on('task:status_updated', handleTaskStatusUpdated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:deleted', handleTaskDeleted);

    return () => {
      socket.off('task:created', handleTaskCreated);
      socket.off('task:status_updated', handleTaskStatusUpdated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:deleted', handleTaskDeleted);
    };
  }, [socket]);

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      !search ||
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.description?.toLowerCase().includes(search.toLowerCase());
    const matchesPriority = !priorityFilter || t.priority === priorityFilter;
    return matchesSearch && matchesPriority;
  });

  const handleDragStart = (event) => {
    const task = tasks.find((t) => t._id === event.active.id);
    setActiveTask(task || null);
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    const taskId = active.id;
    const overId = over.id;

    // Check if dropped onto a column directly or over another task
    let targetStatus = null;
    const columnMatch = COLUMNS.find((c) => c.id === overId);

    if (columnMatch) {
      targetStatus = columnMatch.id;
    } else {
      const overTask = tasks.find((t) => t._id === overId);
      if (overTask) {
        targetStatus = overTask.status;
      }
    }

    if (!targetStatus) return;

    const currentTask = tasks.find((t) => t._id === taskId);
    if (!currentTask || currentTask.status === targetStatus) return;

    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, status: targetStatus } : t))
    );

    // Persist to backend database
    try {
      await api.patch(`/tasks/${taskId}/status`, {
        status: targetStatus,
      });
      toast.success(`Task moved to ${COLUMNS.find((c) => c.id === targetStatus)?.title || targetStatus}`);
    } catch (err) {
      // Rollback on failure
      setTasks((prev) =>
        prev.map((t) => (t._id === taskId ? { ...t, status: currentTask.status } : t))
      );
      toast.error(err.message || 'Failed to update task status in database');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
        <p className="text-xs text-slate-500">Loading Kanban board...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div className="flex items-center space-x-3">
          <Link
            to={`/projects/${projectId}`}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                {project?.name || 'Project'} Kanban Board
              </h1>
              <span className="text-[10px] px-2 py-0.5 bg-indigo-50 text-indigo-700 font-semibold rounded">
                Live Sync
              </span>
            </div>
            <p className="text-xs text-slate-400">Drag cards between columns to update status</p>
          </div>
        </div>

        {/* Action Controls & Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>

          <button
            onClick={() => setCreateColumnStatus('TODO')}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Dnd Board Grid */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              column={col}
              tasks={filteredTasks.filter((t) => t.status === col.id)}
              onAddTask={(status) => setCreateColumnStatus(status)}
              onTaskClick={(id) => setSelectedTaskId(id)}
            />
          ))}
        </div>

        {/* Drag Overlay for smooth preview */}
        <DragOverlay>
          {activeTask ? (
            <div className="bg-white p-3.5 rounded-xl border-2 border-indigo-500 shadow-xl w-64 rotate-2">
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-slate-100">
                {activeTask.priority}
              </span>
              <p className="text-xs font-semibold text-slate-800 mt-2">{activeTask.title}</p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Task Details Modal */}
      {selectedTaskId && (
        <TaskDetailModal
          taskId={selectedTaskId}
          projectId={projectId}
          isOpen={!!selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          onTaskUpdated={(updated) => {
            setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
          }}
          onTaskDeleted={(deletedId) => {
            setTasks((prev) => prev.filter((t) => t._id !== deletedId));
          }}
        />
      )}

      {/* Create Task Modal */}
      {createColumnStatus && (
        <CreateTaskModal
          projectId={projectId}
          initialStatus={createColumnStatus}
          members={members}
          isOpen={!!createColumnStatus}
          onClose={() => setCreateColumnStatus(null)}
          onTaskCreated={(newTask) => {
            setTasks((prev) => [...prev, newTask]);
          }}
        />
      )}
    </div>
  );
};
