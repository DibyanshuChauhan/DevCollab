import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  GitPullRequest,
  CheckCircle2,
  AlertTriangle,
  GitBranch,
  ExternalLink,
  MessageSquare,
  Send,
  ArrowLeft,
  Loader2,
  User,
  Check,
  FileCode,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { useToast } from '../contexts/ToastContext';

export const CodeReviewDetailPage = () => {
  const { reviewId } = useParams();
  const { user } = useAuth();
  const { socket } = useSocket();
  const { toast } = useToast();
  const [review, setReview] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Verdict action state
  const [verdictComment, setVerdictComment] = useState('');
  const [submittingVerdict, setSubmittingVerdict] = useState(false);

  // New inline comment state
  const [newComment, setNewComment] = useState('');
  const [filePath, setFilePath] = useState('');
  const [lineNumber, setLineNumber] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const fetchReview = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`/reviews/${reviewId}`);
      setReview(res.data?.review);
      setComments(res.data?.comments || []);
    } catch (err) {
      setError(err.message || 'Failed to load code review details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReview();
  }, [reviewId]);

  // Real-time socket events
  useEffect(() => {
    if (!socket) return;

    const handleReviewStatus = (updatedReview) => {
      if (updatedReview._id === reviewId) {
        setReview((prev) => ({ ...prev, status: updatedReview.status }));
      }
    };

    const handleNewComment = (payload) => {
      if (payload.reviewId === reviewId) {
        setComments((prev) => [...prev, payload.comment]);
      }
    };

    socket.on('review:status_updated', handleReviewStatus);
    socket.on('review:comment_new', handleNewComment);

    return () => {
      socket.off('review:status_updated', handleReviewStatus);
      socket.off('review:comment_new', handleNewComment);
    };
  }, [socket, reviewId]);

  const handleSetVerdict = async (status) => {
    try {
      setSubmittingVerdict(true);
      const res = await api.patch(`/reviews/${reviewId}/status`, {
        status,
        comment: verdictComment || undefined,
      });
      setReview(res.data?.review);
      setVerdictComment('');
      toast.success(`Review ${status.toLowerCase()} successfully`);
      await fetchReview(); // Refresh review comments
    } catch (err) {
      toast.error(err.message || 'Failed to update review status');
    } finally {
      setSubmittingVerdict(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      setSubmittingComment(true);
      const res = await api.post(`/reviews/${reviewId}/comments`, {
        content: newComment,
        filePath: filePath || undefined,
        lineNumber: lineNumber ? parseInt(lineNumber, 10) : undefined,
      });
      setComments((prev) => [...prev, res.data.comment]);
      setNewComment('');
      setFilePath('');
      setLineNumber('');
      toast.success('Comment posted');
    } catch (err) {
      toast.error(err.message || 'Failed to post comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
        <p className="text-xs text-slate-500">Loading code review...</p>
      </div>
    );
  }

  if (error || !review) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
        {error || 'Review not found'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <Link
              to={review.projectId?._id ? `/projects/${review.projectId._id}/reviews` : '/reviews'}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  {review.title}
                </h1>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded border uppercase ${
                    review.status === 'APPROVED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : review.status === 'CHANGES_REQUESTED'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {review.status.replace('_', ' ')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
                <span className="flex items-center space-x-1 font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                  <GitBranch className="w-3.5 h-3.5 text-slate-400" />
                  <span>{review.sourceBranch}</span>
                  <span>→</span>
                  <span>{review.targetBranch}</span>
                </span>
                <span>Author: <strong className="text-slate-800">{review.authorId?.name}</strong></span>
                <span>Reviewer: <strong className="text-slate-800">{review.reviewerId?.name || 'Unassigned'}</strong></span>
                {review.repositoryUrl && (
                  <a
                    href={review.repositoryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 hover:underline flex items-center space-x-1"
                  >
                    <span>Pull Request URL</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {review.description && (
          <p className="text-xs text-slate-600 mt-4 pt-4 border-t border-slate-100 whitespace-pre-wrap leading-relaxed">
            {review.description}
          </p>
        )}
      </div>

      {/* Code Diff / Snippet Viewer */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-sm">
        <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center space-x-2">
            <FileCode className="w-4 h-4 text-slate-400" />
            <span className="font-mono text-[11px]">Proposed Code Changes / Diff</span>
          </div>
        </div>
        <div className="p-4 overflow-x-auto max-h-[500px]">
          <pre className="text-xs font-mono text-slate-200 leading-relaxed">
            {review.codeDiff || '// No code diff or snippet attached to this review.'}
          </pre>
        </div>
      </div>

      {/* Review Verdict Panel (For Reviewers and Project Leads) */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
        <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
          Review Verdict & Decision
        </h2>
        <div className="space-y-3">
          <textarea
            rows={2}
            value={verdictComment}
            onChange={(e) => setVerdictComment(e.target.value)}
            placeholder="Add a verdict note or checklist for the author..."
            className="w-full p-2.5 text-xs border border-slate-200 rounded-lg focus:border-indigo-500"
          />
          <div className="flex items-center space-x-3">
            <button
              onClick={() => handleSetVerdict('APPROVED')}
              disabled={submittingVerdict}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm flex items-center space-x-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve Changes</span>
            </button>
            <button
              onClick={() => handleSetVerdict('CHANGES_REQUESTED')}
              disabled={submittingVerdict}
              className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg flex items-center space-x-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Request Changes</span>
            </button>
          </div>
        </div>
      </div>

      {/* Review Comments Thread */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center space-x-2">
          <MessageSquare className="w-4 h-4 text-indigo-600" />
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Review Comments & Inline Feedback ({comments.length})
          </h2>
        </div>

        {/* Add comment form */}
        <form onSubmit={handleAddComment} className="space-y-2.5 p-3.5 bg-slate-50 border border-slate-100 rounded-xl">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={filePath}
              onChange={(e) => setFilePath(e.target.value)}
              placeholder="File path (e.g. src/auth.ts)"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
            />
            <input
              type="number"
              value={lineNumber}
              onChange={(e) => setLineNumber(e.target.value)}
              placeholder="Line number (optional)"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
            />
          </div>
          <div className="relative">
            <textarea
              rows={2}
              required
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Leave specific review feedback or suggested change..."
              className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={submittingComment || !newComment.trim()}
              className="absolute right-2 bottom-2 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-medium inline-flex items-center space-x-1"
            >
              <span>Comment</span>
              <Send className="w-3 h-3" />
            </button>
          </div>
        </form>

        {/* Comment list */}
        <div className="space-y-3 pt-2">
          {comments.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">No comments on this review yet.</p>
          ) : (
            comments.map((c) => (
              <div key={c._id} className="p-3.5 bg-slate-50/70 border border-slate-100 rounded-lg text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center">
                      {c.authorId?.name?.charAt(0) || 'U'}
                    </div>
                    <span className="font-semibold text-slate-900">{c.authorId?.name}</span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(c.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {c.filePath && (
                    <span className="font-mono text-[10px] px-2 py-0.5 bg-slate-200 text-slate-700 rounded">
                      {c.filePath} {c.lineNumber ? `:${c.lineNumber}` : ''}
                    </span>
                  )}
                </div>
                <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{c.content}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
