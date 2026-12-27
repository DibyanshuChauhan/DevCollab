import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  FolderGit2,
  Kanban,
  Users,
  GitPullRequest,
  Code2,
  ExternalLink,
  Lock,
  Globe,
  Settings,
  Archive,
  ArchiveRestore,
  Trash2,
  Loader2,
  AlertCircle,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import { useSocket } from '../contexts/SocketContext';
import { useToast } from '../contexts/ToastContext';

export const ProjectOverviewPage = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { joinProject, leaveProject } = useSocket();
  const { toast, confirmModal } = useToast();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchProject = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`/projects/${projectId}`);
      setProject(res.data?.project);
    } catch (err) {
      setError(err.message || 'Failed to fetch project');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProject();
    joinProject(projectId);
    return () => leaveProject(projectId);
  }, [projectId]);

  const handleArchive = async () => {
    const ok = await confirmModal({
      title: 'Archive Project',
      message: 'Are you sure you want to archive this project? It will become read-only until unarchived.',
      confirmText: 'Archive Project',
      variant: 'warning',
    });
    if (!ok) return;

    try {
      setActionLoading(true);
      await api.post(`/projects/${projectId}/archive`);
      toast.success('Project archived successfully');
      await fetchProject();
    } catch (err) {
      toast.error(err.message || 'Failed to archive project');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnarchive = async () => {
    const ok = await confirmModal({
      title: 'Unarchive Project',
      message: 'Restore and unarchive this project to resume active development?',
      confirmText: 'Unarchive Project',
      variant: 'primary',
    });
    if (!ok) return;

    try {
      setActionLoading(true);
      await api.post(`/projects/${projectId}/unarchive`);
      toast.success('Project unarchived and restored to active state');
      await fetchProject();
    } catch (err) {
      toast.error(err.message || 'Failed to unarchive project');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirmModal({
      title: 'Delete Project Permanently',
      message: 'Permanently delete this project and all associated tasks, reviews, and snippets? This action cannot be undone.',
      confirmText: 'Delete Permanently',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      setActionLoading(true);
      await api.delete(`/projects/${projectId}`);
      toast.success('Project deleted successfully');
      navigate('/projects');
    } catch (err) {
      toast.error(err.message || 'Failed to delete project');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
        <p className="text-xs text-slate-500">Loading project details...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-start space-x-3">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Unable to access project</p>
          <p className="text-xs mt-1">{error || 'Project not found'}</p>
          <Link to="/projects" className="mt-3 inline-block text-xs font-semibold underline">
            Back to projects
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = project.currentUserRole === 'OWNER';

  return (
    <div className="space-y-6">
      {/* Archived Notice Banner */}
      {project.status === 'ARCHIVED' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-amber-900 text-xs">This project is currently archived</p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                Tasks, code reviews, and snippets are preserved in read-only mode.
              </p>
            </div>
          </div>
          {isOwner && (
            <button
              onClick={handleUnarchive}
              disabled={actionLoading}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors self-start sm:self-auto shrink-0 inline-flex items-center space-x-1.5"
            >
              <ArchiveRestore className="w-3.5 h-3.5" />
              <span>Unarchive Project</span>
            </button>
          )}
        </div>
      )}

      {/* Project Header Banner */}
      <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white font-bold text-lg flex items-center justify-center shadow-sm">
              {project.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">{project.name}</h1>
                <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 rounded uppercase">
                  {project.status}
                </span>
                {project.visibility === 'PRIVATE' ? (
                  <span className="text-[10px] text-slate-400 flex items-center">
                    <Lock className="w-3 h-3 mr-0.5" />
                    Private
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 flex items-center">
                    <Globe className="w-3 h-3 mr-0.5" />
                    Public
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-2xl">
                {project.description || 'No description provided for this repository.'}
              </p>
              {project.repositoryUrl && (
                <a
                  href={project.repositoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 text-xs text-indigo-600 hover:text-indigo-800 mt-2 font-medium"
                >
                  <span>{project.repositoryUrl}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500 font-medium mr-1">Your Role:</span>
            <span className="text-xs font-bold px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg">
              {project.currentUserRole}
            </span>
          </div>
        </div>

        {/* Tab Links Bar */}
        <div className="flex items-center space-x-2 mt-6 pt-4 border-t border-slate-100 overflow-x-auto text-xs font-medium">
          <Link
            to={`/projects/${projectId}`}
            className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-semibold"
          >
            Overview
          </Link>
          <Link
            to={`/projects/${projectId}/board`}
            className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          >
            Kanban Board
          </Link>
          <Link
            to={`/projects/${projectId}/team`}
            className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          >
            Team & Members
          </Link>
          <Link
            to={`/projects/${projectId}/reviews`}
            className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          >
            Code Reviews
          </Link>
          <Link
            to={`/projects/${projectId}/snippets`}
            className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          >
            Snippets
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Link
          to={`/projects/${projectId}/board`}
          className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm hover:border-indigo-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400 group-hover:text-indigo-600">
            <span className="text-xs font-medium">Tasks</span>
            <Kanban className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold text-slate-900 mt-2">{project.counts?.tasks || 0}</p>
          <p className="text-[11px] text-indigo-600 mt-1 font-medium flex items-center space-x-1">
            <span>Open Kanban</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>

        <Link
          to={`/projects/${projectId}/team`}
          className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm hover:border-indigo-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400 group-hover:text-indigo-600">
            <span className="text-xs font-medium">Team Members</span>
            <Users className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold text-slate-900 mt-2">{project.counts?.members || 1}</p>
          <p className="text-[11px] text-slate-400 mt-1">Developers & leads</p>
        </Link>

        <Link
          to={`/projects/${projectId}/reviews`}
          className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm hover:border-indigo-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400 group-hover:text-indigo-600">
            <span className="text-xs font-medium">Code Reviews</span>
            <GitPullRequest className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold text-slate-900 mt-2">{project.counts?.reviews || 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">PR diffs & verdicts</p>
        </Link>

        <Link
          to={`/projects/${projectId}/snippets`}
          className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm hover:border-indigo-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400 group-hover:text-indigo-600">
            <span className="text-xs font-medium">Snippets</span>
            <Code2 className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold text-slate-900 mt-2">{project.counts?.snippets || 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">Shared code blocks</p>
        </Link>
      </div>

      {/* Owner Danger Zone Settings */}
      {isOwner && (
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">Project Administration</h2>
          <p className="text-xs text-slate-500 mb-4">
            Manage project lifecycle, archiving, or deletion.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {project.status === 'ARCHIVED' ? (
              <button
                onClick={handleUnarchive}
                disabled={actionLoading}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors"
              >
                <ArchiveRestore className="w-3.5 h-3.5" />
                <span>Unarchive Project</span>
              </button>
            ) : (
              <button
                onClick={handleArchive}
                disabled={actionLoading}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Archive Project</span>
              </button>
            )}

            <button
              onClick={handleDelete}
              disabled={actionLoading}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Project</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
