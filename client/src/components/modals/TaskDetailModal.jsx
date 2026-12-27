import React, { useState, useEffect } from 'react';
import {
  X,
  Clock,
  User,
  Tag,
  AlertCircle,
  MessageSquare,
  Send,
  Trash2,
  Edit2,
  Check,
  Loader2,
  Calendar,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { useToast } from '../../contexts/ToastContext';

export const TaskDetailModal = ({ taskId, projectId, isOpen, onClose, onTaskUpdated, onTaskDeleted }) => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { toast, confirmModal } = useToast();
  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentContent, setEditingCommentContent] = useState('');
  const [projectMembers, setProjectMembers] = useState([]);

  const fetchTaskDetails = async () => {
    try {
      setLoading(true);
      const [taskRes, commentsRes, membersRes] = await Promise.all([
        api.get(`/tasks/${taskId}`),
        api.get(`/tasks/${taskId}/comments`),
        api.get(`/projects/${projectId}/members`),
      ]);
      setTask(taskRes.data?.task);
      setComments(commentsRes.data?.comments || []);
      setProjectMembers(membersRes.data?.members || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && taskId) {
      fetchTaskDetails();
    }
  }, [isOpen, taskId]);

  // Real-time socket comment listener
  useEffect(() => {
    if (!socket || !isOpen) return;

    const handleNewComment = (payload) => {
      if (payload.taskId === taskId) {
        setComments((prev) => [...prev, payload.comment]);
      }
    };

    const handleCommentUpdated = (payload) => {
      if (payload.taskId === taskId) {
        setComments((prev) =>
          prev.map((c) => (c._id === payload.comment._id ? payload.comment : c))
        );
      }
    };

    const handleCommentDeleted = (payload) => {
      if (payload.taskId === taskId) {
        setComments((prev) => prev.filter((c) => c._id !== payload.commentId));
      }
    };

    socket.on('comment:new', handleNewComment);
    socket.on('comment:updated', handleCommentUpdated);
    socket.on('comment:deleted', handleCommentDeleted);

    return () => {
      socket.off('comment:new', handleNewComment);
      socket.off('comment:updated', handleCommentUpdated);
      socket.off('comment:deleted', handleCommentDeleted);
    };
  }, [socket, taskId, isOpen]);

  if (!isOpen) return null;

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      setSubmittingComment(true);
      const res = await api.post(`/tasks/${taskId}/comments`, { content: newComment });
      setComments((prev) => [...prev, res.data.comment]);
      setNewComment('');
      toast.success('Comment posted');
    } catch (err) {
      toast.error(err.message || 'Failed to post comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleUpdateComment = async (commentId) => {
    if (!editingCommentContent.trim()) return;
    try {
      const res = await api.patch(`/comments/${commentId}`, { content: editingCommentContent });
      setComments((prev) =>
        prev.map((c) => (c._id === commentId ? res.data.comment : c))
      );
      setEditingCommentId(null);
      toast.success('Comment updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update comment');
    }
  };

  const handleDeleteComment = async (commentId) => {
    const ok = await confirmModal({
      title: 'Delete Comment',
      message: 'Are you sure you want to delete this comment?',
      confirmText: 'Delete Comment',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      toast.success('Comment deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete comment');
    }
  };

  const handleAssigneeChange = async (newAssigneeId) => {
    try {
      const res = await api.patch(`/tasks/${taskId}`, {
        assigneeId: newAssigneeId || null,
      });
      setTask(res.data.task);
      if (onTaskUpdated) onTaskUpdated(res.data.task);
      toast.success('Task assignee updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update assignee');
    }
  };

  const handlePriorityChange = async (newPriority) => {
    try {
      const res = await api.patch(`/tasks/${taskId}`, { priority: newPriority });
      setTask(res.data.task);
      if (onTaskUpdated) onTaskUpdated(res.data.task);
      toast.success(`Priority updated to ${newPriority}`);
    } catch (err) {
      toast.error(err.message || 'Failed to update priority');
    }
  };

  const handleDeleteTask = async () => {
    const ok = await confirmModal({
      title: 'Delete Task',
      message: 'Are you sure you want to delete this task? All associated comments will also be permanently removed.',
      confirmText: 'Delete Task',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await api.delete(`/tasks/${taskId}`);
      toast.success('Task deleted successfully');
      onClose();
      if (onTaskDeleted) onTaskDeleted(taskId);
    } catch (err) {
      toast.error(err.message || 'Failed to delete task');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
              {task?.status}
            </span>
            <span className="text-xs text-slate-400">· Task #{task?._id?.slice(-4)}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleDeleteTask}
              title="Delete task"
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-2" />
            <p className="text-xs text-slate-500">Loading task...</p>
          </div>
        ) : task ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Title & Description */}
            <div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">{task.title}</h2>
              <p className="text-xs text-slate-600 mt-2 whitespace-pre-wrap leading-relaxed">
                {task.description || 'No description provided.'}
              </p>
            </div>

            {/* Metadata Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-100 rounded-xl text-xs">
              <div>
                <span className="text-slate-400 block mb-1">Assignee</span>
                <select
                  value={task.assigneeId?._id || ''}
                  onChange={(e) => handleAssigneeChange(e.target.value)}
                  className="bg-white border border-slate-200 text-slate-800 text-xs rounded px-2 py-1 w-full"
                >
                  <option value="">Unassigned</option>
                  {projectMembers.map((m) => (
                    <option key={m.userId?._id} value={m.userId?._id}>
                      {m.userId?.name} ({m.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-slate-400 block mb-1">Priority</span>
                <select
                  value={task.priority}
                  onChange={(e) => handlePriorityChange(e.target.value)}
                  className="bg-white border border-slate-200 text-slate-800 text-xs rounded px-2 py-1 w-full"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>

              <div>
                <span className="text-slate-400 block mb-1">Reporter</span>
                <span className="font-semibold text-slate-800 block pt-1">
                  {task.reporterId?.name || 'Unknown'}
                </span>
              </div>
            </div>

            {/* Labels */}
            {task.labels && task.labels.length > 0 && (
              <div className="flex items-center space-x-1.5 flex-wrap">
                <Tag className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {task.labels.map((lbl, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-medium px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            {/* Discussion & Comments Thread */}
            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center space-x-2 mb-4">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Discussion ({comments.length})
                </h3>
              </div>

              {/* Comment Input */}
              <form onSubmit={handleAddComment} className="mb-5">
                <div className="relative">
                  <textarea
                    rows={2}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Leave a comment or update for the team..."
                    className="w-full p-3 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={submittingComment || !newComment.trim()}
                    className="absolute right-2.5 bottom-2.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-medium inline-flex items-center space-x-1 disabled:opacity-50"
                  >
                    {submittingComment ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <>
                        <span>Post</span>
                        <Send className="w-3 h-3" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Comment Stream */}
              <div className="space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    No comments yet. Be the first to start the discussion!
                  </p>
                ) : (
                  comments.map((comment) => {
                    const isAuthor = comment.authorId?._id === user?.id;
                    const isEditing = editingCommentId === comment._id;

                    return (
                      <div
                        key={comment._id}
                        className="p-3 bg-slate-50/70 border border-slate-100 rounded-lg text-xs"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center space-x-2">
                            <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center">
                              {comment.authorId?.name?.charAt(0) || 'U'}
                            </div>
                            <span className="font-semibold text-slate-800">
                              {comment.authorId?.name}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(comment.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          {isAuthor && !isEditing && (
                            <div className="flex items-center space-x-1">
                              <button
                                onClick={() => {
                                  setEditingCommentId(comment._id);
                                  setEditingCommentContent(comment.content);
                                }}
                                className="text-slate-400 hover:text-slate-600 p-0.5"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => handleDeleteComment(comment._id)}
                                className="text-slate-400 hover:text-rose-600 p-0.5"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="mt-2 space-y-2">
                            <input
                              type="text"
                              value={editingCommentContent}
                              onChange={(e) => setEditingCommentContent(e.target.value)}
                              className="w-full px-2 py-1 text-xs border rounded bg-white"
                            />
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleUpdateComment(comment._id)}
                                className="px-2 py-0.5 bg-indigo-600 text-white rounded text-[11px] font-medium"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingCommentId(null)}
                                className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {comment.content}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
