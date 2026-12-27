import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Users2, CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export const AcceptInvitationPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [projectId, setProjectId] = useState(null);
  const [error, setError] = useState('');

  const handleAccept = async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError('');
      const res = await api.post('/invitations/accept', { token });
      setSuccess(true);
      setProjectId(res.data?.projectId);
    } catch (err) {
      setError(err.message || 'Failed to accept invitation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white font-bold text-xl flex items-center justify-center mx-auto shadow-md">
            DC
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900 tracking-tight">
            DevCollab Workspace Invitation
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            You have been invited to collaborate on a software engineering project.
          </p>
        </div>

        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10">
          {!token ? (
            <div className="text-center p-4">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-800">Invalid Invitation Link</p>
              <p className="text-xs text-slate-500 mt-1">
                No invitation token found in the URL. Please check the link from your team leader.
              </p>
              <Link
                to="/dashboard"
                className="mt-4 inline-block px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg"
              >
                Go to Dashboard
              </Link>
            </div>
          ) : success ? (
            <div className="text-center p-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-900">Invitation Accepted!</h3>
              <p className="text-xs text-slate-500 mt-1">
                You are now a member of this project workspace.
              </p>
              <button
                onClick={() => navigate(projectId ? `/projects/${projectId}` : '/projects')}
                className="mt-5 w-full inline-flex items-center justify-center space-x-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm"
              >
                <span>Enter Project Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {isAuthenticated ? (
                <div>
                  <div className="p-3.5 bg-slate-50 rounded-lg text-xs text-slate-600 mb-4 border border-slate-100">
                    Logged in as: <span className="font-semibold text-slate-900">{user?.name}</span> ({user?.email})
                  </div>

                  <button
                    onClick={handleAccept}
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-all flex items-center justify-center disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        Joining project...
                      </>
                    ) : (
                      'Accept & Join Project'
                    )}
                  </button>
                </div>
              ) : (
                <div className="text-center space-y-3">
                  <p className="text-xs text-slate-600">
                    Please log in or register to accept this invitation with your DevCollab account.
                  </p>
                  <Link
                    to={`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`}
                    className="w-full inline-block py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm"
                  >
                    Log In to Accept
                  </Link>
                  <Link
                    to="/register"
                    className="w-full inline-block py-2 px-4 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
                  >
                    Create a New Account
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
