import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  FolderGit2,
  CheckCircle2,
  UserX,
  UserCheck,
  Search,
  Filter,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export const AdminDashboardPage = () => {
  const { user } = useAuth();
  const { toast, confirmModal } = useToast();
  const [metrics, setMetrics] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState(null);

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (statusFilter) params.append('status', statusFilter);

      const [dashRes, usersRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get(`/admin/users?${params.toString()}`),
      ]);

      setMetrics(dashRes.data?.metrics);
      setUsers(usersRes.data?.users || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAdminData();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  const handleToggleUserStatus = async (targetUser) => {
    if (targetUser._id === user?.id) {
      toast.warning('You cannot deactivate your own administrator account');
      return;
    }

    const action = targetUser.isActive ? 'deactivate' : 'activate';
    const ok = await confirmModal({
      title: `${action.charAt(0).toUpperCase() + action.slice(1)} User Account`,
      message: `Are you sure you want to ${action} user "${targetUser.name}" (${targetUser.email})?`,
      confirmText: action === 'deactivate' ? 'Deactivate User' : 'Activate User',
      variant: action === 'deactivate' ? 'danger' : 'primary',
    });
    if (!ok) return;

    try {
      setUpdatingUserId(targetUser._id);
      await api.patch(`/admin/users/${targetUser._id}/status`, {
        isActive: !targetUser.isActive,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u._id === targetUser._id ? { ...u, isActive: !targetUser.isActive } : u
        )
      );
      toast.success(`User ${action}d successfully`);
    } catch (err) {
      toast.error(err.message || 'Failed to update user status');
    } finally {
      setUpdatingUserId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-3 pb-4 border-b border-slate-200">
        <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-sm">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Platform Administration
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Overview of registered users, workspace metrics, and account statuses.
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500">Registered Users</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{metrics?.totalUsers || 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {metrics?.activeUsers || 0} active · {metrics?.inactiveUsers || 0} suspended
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500">Total Projects</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{metrics?.totalProjects || 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">{metrics?.activeProjects || 0} active workspaces</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500">Platform Tasks</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{metrics?.totalTasks || 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">{metrics?.completedTasks || 0} completed</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-medium text-slate-500">Task Completion Rate</span>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{metrics?.taskCompletionRate || 0}%</p>
          <p className="text-[11px] text-slate-400 mt-1">Across all repositories</p>
        </div>
      </div>

      {/* Users Management Section */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4 text-slate-600" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Manage Users ({users.length})
            </h2>
          </div>

          <div className="flex items-center space-x-2.5">
            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search user..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Suspended</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-100">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Platform Role</th>
                <th className="px-5 py-3">Account Status</th>
                <th className="px-5 py-3">Registered</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center border border-indigo-200">
                        {u.name?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                        u.platformRole === 'ADMIN'
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {u.platformRole}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {u.platformRole !== 'ADMIN' && (
                      <button
                        onClick={() => handleToggleUserStatus(u)}
                        disabled={updatingUserId === u._id}
                        className={`text-xs font-semibold px-2.5 py-1 rounded transition-colors ${
                          u.isActive
                            ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200'
                            : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
                        }`}
                      >
                        {updatingUserId === u._id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin inline" />
                        ) : u.isActive ? (
                          'Suspend'
                        ) : (
                          'Activate'
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
