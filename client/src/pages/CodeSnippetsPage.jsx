import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Code2,
  Plus,
  Search,
  Filter,
  Copy,
  Check,
  Trash2,
  Calendar,
  Loader2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { CreateSnippetModal } from '../components/modals/CreateSnippetModal';

export const CodeSnippetsPage = () => {
  const { projectId } = useParams();
  const { user } = useAuth();
  const { toast, confirmModal } = useToast();
  const [snippets, setSnippets] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const fetchSnippets = async () => {
    try {
      setLoading(true);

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
        if (search) params.append('search', search);
        if (languageFilter) params.append('language', languageFilter);

        const res = await api.get(`/projects/${currentId}/snippets?${params.toString()}`);
        setSnippets(res.data?.snippets || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSnippets();
  }, [selectedProjectId, search, languageFilter]);

  const handleCopy = (id, code) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    toast.info('Snippet code copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (snippetId) => {
    const ok = await confirmModal({
      title: 'Delete Code Snippet',
      message: 'Are you sure you want to delete this code snippet? This cannot be undone.',
      confirmText: 'Delete Snippet',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await api.delete(`/snippets/${snippetId}`);
      setSnippets((prev) => prev.filter((s) => s._id !== snippetId));
      toast.success('Snippet deleted successfully');
    } catch (err) {
      toast.error(err.message || 'Failed to delete snippet');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Code Snippets</h1>
          <p className="text-xs text-slate-500 mt-1">
            Store, search, and share reusable algorithms and boilerplate with your team.
          </p>
        </div>

        {selectedProjectId && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center space-x-2 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>New Snippet</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3 w-full sm:w-auto">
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

          <div className="relative w-48 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search snippets..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
            />
          </div>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="">All Languages</option>
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="java">Java</option>
            <option value="c">C / C++</option>
            <option value="html">HTML / CSS</option>
            <option value="sql">SQL</option>
          </select>
        </div>
      </div>

      {/* Snippet Cards */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
          <p className="text-xs text-slate-500">Loading snippets...</p>
        </div>
      ) : snippets.length === 0 ? (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-xl">
          <Code2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800">No snippets found</h3>
          <p className="text-xs text-slate-400 mt-1">
            Create snippet templates or helper scripts to save time across your team.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {snippets.map((snippet) => (
            <div
              key={snippet._id}
              className="bg-white rounded-xl border border-slate-200/80 shadow-sm flex flex-col overflow-hidden"
            >
              <div className="p-4 border-b border-slate-100 flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold">
                      {snippet.language}
                    </span>
                    <h3 className="text-xs font-bold text-slate-900">{snippet.title}</h3>
                  </div>
                  {snippet.description && (
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{snippet.description}</p>
                  )}
                </div>

                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    onClick={() => handleCopy(snippet._id, snippet.code)}
                    title="Copy to clipboard"
                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded transition-colors inline-flex items-center space-x-1"
                  >
                    {copiedId === snippet._id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {snippet.authorId?._id === user?.id && (
                    <button
                      onClick={() => handleDelete(snippet._id)}
                      title="Delete snippet"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Code display block */}
              <div className="p-3.5 bg-slate-900 overflow-x-auto flex-1 max-h-56">
                <pre className="text-xs font-mono text-slate-200 leading-relaxed">
                  {snippet.code}
                </pre>
              </div>

              <div className="px-4 py-2 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                <span>By {snippet.authorId?.name}</span>
                <span>{new Date(snippet.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedProjectId && (
        <CreateSnippetModal
          projectId={selectedProjectId}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSnippetCreated={() => fetchSnippets()}
        />
      )}
    </div>
  );
};
