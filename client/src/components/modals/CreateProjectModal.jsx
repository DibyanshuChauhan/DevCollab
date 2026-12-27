import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, FolderGit2, Loader2, Lock, Globe } from 'lucide-react';
import { api } from '../../services/api';

const createProjectSchema = z.object({
  name: z.string().min(2, 'Project name must be at least 2 characters').max(80),
  description: z.string().max(1000).optional(),
  repositoryUrl: z.string().url('Invalid URL').or(z.literal('')).optional(),
  visibility: z.enum(['PRIVATE', 'PUBLIC']).default('PRIVATE'),
});

export const CreateProjectModal = ({ isOpen, onClose, onProjectCreated }) => {
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: '',
      description: '',
      repositoryUrl: '',
      visibility: 'PRIVATE',
    },
  });

  const currentVisibility = watch('visibility');

  if (!isOpen) return null;

  const onSubmit = async (values) => {
    try {
      setIsSubmitting(true);
      setServerError('');
      const res = await api.post('/projects', values);
      reset();
      onClose();
      if (onProjectCreated) {
        onProjectCreated(res.data.project);
      }
    } catch (err) {
      setServerError(err.message || 'Failed to create project');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <FolderGit2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Create New Project</h2>
              <p className="text-xs text-slate-500">Initialize a collaborative workspace</p>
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
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {serverError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {serverError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Project Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Acme Cloud Dashboard"
              {...register('name')}
              className={`w-full px-3 py-2 text-sm bg-white border rounded-lg focus:border-indigo-500 transition-colors ${
                errors.name ? 'border-rose-400' : 'border-slate-200'
              }`}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-500">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Brief summary of goals and development scope..."
              {...register('description')}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:border-indigo-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Repository URL (Optional)
            </label>
            <input
              type="text"
              placeholder="https://github.com/organization/repo"
              {...register('repositoryUrl')}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:border-indigo-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Visibility
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label
                className={`flex items-start p-3 border rounded-lg cursor-pointer transition-all ${
                  currentVisibility === 'PRIVATE'
                    ? 'border-indigo-600 bg-indigo-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  value="PRIVATE"
                  {...register('visibility')}
                  className="sr-only"
                />
                <Lock className="w-4 h-4 text-indigo-600 mt-0.5 mr-2 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-slate-800">Private</p>
                  <p className="text-[11px] text-slate-500">Only invited members can access</p>
                </div>
              </label>

              <label
                className={`flex items-start p-3 border rounded-lg cursor-pointer transition-all ${
                  currentVisibility === 'PUBLIC'
                    ? 'border-indigo-600 bg-indigo-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  value="PUBLIC"
                  {...register('visibility')}
                  className="sr-only"
                />
                <Globe className="w-4 h-4 text-slate-600 mt-0.5 mr-2 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-slate-800">Public</p>
                  <p className="text-[11px] text-slate-500">Visible to organization members</p>
                </div>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Creating...
                </>
              ) : (
                'Create Project'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
