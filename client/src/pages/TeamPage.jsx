import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Users,
  UserPlus,
  Mail,
  Shield,
  Trash2,
  Copy,
  Check,
  Clock,
  ArrowLeft,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export const TeamPage = () => {
  const { projectId } = useParams();
  const { user } = useAuth();
  const { toast, confirmModal } = useToast();
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Invite Form State
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('DEVELOPER');
  const [inviting, setInviting] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      const [membersRes, invitesRes] = await Promise.all([
        api.get(`/projects/${projectId}/members`),
        api.get(`/projects/${projectId}/invitations`),
      ]);
      setMembers(membersRes.data?.members || []);
      setInvitations(invitesRes.data?.invitations || []);
    } catch (err) {
      setError(err.message || 'Failed to load team data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [projectId]);

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail) return;

    try {
      setInviting(true);
      setError('');
      setInviteSuccess(null);
      const res = await api.post(`/projects/${projectId}/invitations`, {
        email: inviteEmail,
        role: inviteRole,
      });
      setInviteSuccess(res.data.invitation);
      setInviteEmail('');
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRevokeInvite = async (invitationId) => {
    const ok = await confirmModal({
      title: 'Revoke Invitation',
      message: 'Revoke this pending invitation link? Anyone with this link will no longer be able to join.',
      confirmText: 'Revoke Invitation',
      variant: 'warning',
    });
    if (!ok) return;

    try {
      await api.delete(`/projects/${projectId}/invitations/${invitationId}`);
      setInvitations((prev) => prev.filter((i) => i._id !== invitationId));
      toast.success('Invitation revoked successfully');
    } catch (err) {
      toast.error(err.message || 'Failed to revoke invitation');
    }
  };

  const handleUpdateRole = async (memberId, newRole) => {
    try {
      await api.patch(`/projects/${projectId}/members/${memberId}`, {
        role: newRole,
      });
      setMembers((prev) =>
        prev.map((m) => (m._id === memberId ? { ...m, role: newRole } : m))
      );
      toast.success('Member role updated successfully');
    } catch (err) {
      toast.error(err.message || 'Failed to update member role');
    }
  };

  const handleRemoveMember = async (memberId) => {
    const ok = await confirmModal({
      title: 'Remove Member',
      message: 'Remove this developer from the project? They will immediately lose access to project repositories and tasks.',
      confirmText: 'Remove Member',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await api.delete(`/projects/${projectId}/members/${memberId}`);
      setMembers((prev) => prev.filter((m) => m._id !== memberId));
      toast.success('Member removed from project');
    } catch (err) {
      toast.error(err.message || 'Failed to remove member');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(true);
    toast.info('Invitation link copied to clipboard');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div className="flex items-center space-x-3">
          <Link
            to={`/projects/${projectId}`}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Team Management</h1>
            <p className="text-xs text-slate-400">Manage developer roles, permissions, and invitations</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Invite Member Section */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center space-x-2 mb-3">
          <UserPlus className="w-4 h-4 text-indigo-600" />
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Invite New Member
          </h2>
        </div>

        <form onSubmit={handleSendInvite} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="collaborator@example.com"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Project Role
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
            >
              <option value="DEVELOPER">Developer (Build & Review)</option>
              <option value="MAINTAINER">Maintainer (Manage & Invite)</option>
              <option value="VIEWER">Viewer (Read Only)</option>
              <option value="OWNER">Owner (Full Control)</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={inviting}
              className="w-full py-2 px-3 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors flex items-center justify-center disabled:opacity-50"
            >
              {inviting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                'Generate Invitation'
              )}
            </button>
          </div>
        </form>

        {/* Invitation Link Box */}
        {inviteSuccess && (
          <div className="mt-4 p-3.5 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs">
            <div className="flex items-center justify-between font-semibold text-indigo-900 mb-1">
              <span>Invitation Link Created!</span>
              <span className="text-[11px] font-normal text-indigo-700">Expires in 7 days</span>
            </div>
            <p className="text-slate-600 text-[11px] mb-2">
              Share this secure invitation link with <span className="font-semibold text-slate-900">{inviteSuccess.email}</span>:
            </p>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                readOnly
                value={inviteSuccess.inviteLink}
                className="w-full px-2 py-1 text-xs bg-white border border-indigo-200 rounded text-slate-700 font-mono select-all"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(inviteSuccess.inviteLink)}
                className="px-2.5 py-1 bg-indigo-600 text-white rounded text-xs font-medium hover:bg-indigo-700 shrink-0 inline-flex items-center space-x-1"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Current Members Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4 text-slate-500" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Project Members ({members.length})
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-100">
              <tr>
                <th className="px-5 py-3">Member</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((member) => (
                <tr key={member._id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-200">
                        {member.userId?.name?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{member.userId?.name}</p>
                        <p className="text-[11px] text-slate-400">{member.userId?.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <select
                      value={member.role}
                      onChange={(e) => handleUpdateRole(member._id, e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-700"
                    >
                      <option value="OWNER">Owner</option>
                      <option value="MAINTAINER">Maintainer</option>
                      <option value="DEVELOPER">Developer</option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">
                    {new Date(member.joinedAt).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => handleRemoveMember(member._id)}
                      title="Remove member"
                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Invitations Table */}
      {invitations.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Pending Invitations ({invitations.length})
              </h2>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Invited Email</th>
                  <th className="px-5 py-3">Assigned Role</th>
                  <th className="px-5 py-3">Invited By</th>
                  <th className="px-5 py-3">Expires At</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invitations.map((invite) => (
                  <tr key={invite._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{invite.email}</td>
                    <td className="px-5 py-3.5">
                      <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                        {invite.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {invite.invitedBy?.name || 'Workspace Lead'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {new Date(invite.expiresAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => handleRevokeInvite(invite._id)}
                        className="text-xs font-medium text-rose-600 hover:text-rose-800"
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
