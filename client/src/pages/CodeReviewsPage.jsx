import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  GitPullRequest,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  GitBranch,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { api } from '../services/api';
import { CreateReviewModal } from '../components/modals/CreateReviewModal';

const statusBadges = {
  PENDING: { label: 'Pending Review', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  APPROVED: { label: 'Approved', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CHANGES_REQUESTED: { label: 'Changes Requested', color: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const CodeReviewsPage = () => {
  const { projectId } = useParams();
  const [reviews, setReviews] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [projectMembers, setProjectMembers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchReviews = async () => {
    try {
      setLoading(true);

      // If no project specified in URL, load user projects first
      let currentId = selectedProjectId;
      if (!currentId) {
        const projRes = await api.get('/projects');
        const projs = projRes.data?.projects || [];
        setProjects(projs);
        if (projs.length > 0) {
          currentId = projs[0]._id;
          setSelectedProjectId(currentId);
        }
      }

      if (currentId) {
        const params = new URLSearchParams();
        if (statusFilter) params.append('status', statusFilter);

        const [reviewsRes, membersRes] = await Promise.all([
          api.get(`/projects/${currentId}/reviews?${params.toString()}`),
          api.get(`/projects/${currentId}/members`),
        ]);
        setReviews(reviewsRes.data?.reviews || []);
        setProjectMembers(membersRes.data?.members || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [selectedProjectId, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Code Reviews</h1>
          <p className="text-xs text-slate-500 mt-1">
            Submit pull requests, review diffs, and approve code before merging.
          </p>
        </div>

        {selectedProjectId && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center space-x-2 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Request Review</span>
          </button>
        )}
      </div>

      {/* Filter and Project Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          {projects.length > 0 && !projectId && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium text-slate-700 focus:border-indigo-500"
            >
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="CHANGES_REQUESTED">Changes Requested</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
          <p className="text-xs text-slate-500">Loading code reviews...</p>
        </div>
      ) : reviews.length === 0 ? (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-xl">
          <GitPullRequest className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800">No code review requests</h3>
          <p className="text-xs text-slate-400 mt-1">
            Submit a review request with branch details and code diff to get feedback from teammates.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden divide-y divide-slate-100">
          {reviews.map((rev) => {
            const badge = statusBadges[rev.status] || statusBadges.PENDING;
            return (
              <Link
                key={rev._id}
                to={`/reviews/${rev._id}`}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-slate-50/80 transition-colors gap-3 group"
              >
                <div className="flex items-start space-x-3.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                    <GitPullRequest className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                        {rev.title}
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${badge.color}`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex items-center space-x-3 mt-1.5 text-[11px] text-slate-500">
                      <span className="flex items-center space-x-1 font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                        <GitBranch className="w-3 h-3 text-slate-400" />
                        <span>{rev.sourceBranch}</span>
                        <span>→</span>
                        <span>{rev.targetBranch}</span>
                      </span>
                      <span>By {rev.authorId?.name}</span>
                      <span>·</span>
                      <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-3 self-end sm:self-auto text-xs">
                  {rev.reviewerId ? (
                    <span className="text-[11px] text-slate-500">
                      Reviewer: <strong className="text-slate-700">{rev.reviewerId.name}</strong>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">No reviewer assigned</span>
                  )}
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {selectedProjectId && (
        <CreateReviewModal
          projectId={selectedProjectId}
          members={projectMembers}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onReviewCreated={() => fetchReviews()}
        />
      )}
    </div>
  );
};
