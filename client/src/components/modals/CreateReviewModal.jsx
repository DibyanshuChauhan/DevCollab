import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, GitPullRequest, Loader2 } from 'lucide-react';
import { api } from '../../services/api';

const createReviewSchema = z.object({
  title: z.string().min(1, 'Title is required').max(150),
  description: z.string().max(3000).optional(),
  sourceBranch: z.string().min(1, 'Source branch is required').trim(),
  targetBranch: z.string().min(1, 'Target branch is required').trim().default('main'),
  repositoryUrl: z.string().url('Invalid URL').or(z.literal('')).optional(),
  codeDiff: z.string().optional(),
  reviewerId: z.string().optional(),
});

export const CreateReviewModal = ({
  projectId,
  members = [],
  isOpen,
  onClose,
  onReviewCreated,
}) => {
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createReviewSchema),
    defaultValues: {
      title: '',
      description: '',
      sourceBranch: '',
      targetBranch: 'main',
      repositoryUrl: '',
      codeDiff: '',
      reviewerId: '',
    },
  });

  if (!isOpen) return null;

  const onSubmit = async (values) => {
    try {
      setIsSubmitting(true);
      setServerError('');

      const payload = {
        ...values,
        reviewerId: values.reviewerId || null,
      };

      const res = await api.post(`/projects/${projectId}/reviews`, payload);
      reset();
      onClose();
      if (onReviewCreated) onReviewCreated(res.data.review);
    } catch (err) {
      setServerError(err.message || 'Failed to submit code review request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <GitPullRequest className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Request Code Review</h2>
              <p className="text-xs text-slate-500">Submit branch changes or diff for feedback</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 rounded-lg p-1 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4 overflow-y-auto flex-1">
          {serverError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {serverError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Review Title *
            </label>
            <input
              type="text"
              placeholder="e.g. Refactor authentication middleware & add refresh token tests"
              {...register('title')}
              className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:border-indigo-500 transition-colors ${
                errors.title ? 'border-rose-400' : 'border-slate-200'
              }`}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-500">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Source Branch *
              </label>
              <input
                type="text"
                placeholder="feat/auth-middleware"
                {...register('sourceBranch')}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
              />
              {errors.sourceBranch && (
                <p className="mt-1 text-xs text-rose-500">{errors.sourceBranch.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Target Branch *
              </label>
              <input
                type="text"
                placeholder="main"
                {...register('targetBranch')}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Assigned Reviewer
              </label>
              <select
                {...register('reviewerId')}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
              >
                <option value="">Any project maintainer</option>
                {members.map((m) => (
                  <option key={m.userId?._id} value={m.userId?._id}>
                    {m.userId?.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                PR / Git URL (Optional)
              </label>
              <input
                type="text"
                placeholder="https://github.com/org/repo/pull/12"
                {...register('repositoryUrl')}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Description / Summary of Changes
            </label>
            <textarea
              rows={2}
              placeholder="What changes did you make and how should the reviewer verify them?"
              {...register('description')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Code Diff / Snippet (Optional)
            </label>
            <textarea
              rows={4}
              placeholder="Paste git diff or changed code snippet here..."
              {...register('codeDiff')}
              className="w-full p-2.5 text-xs font-mono bg-slate-900 text-slate-100 rounded-lg border border-slate-800 focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Submitting...
                </>
              ) : (
                'Submit Review Request'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
