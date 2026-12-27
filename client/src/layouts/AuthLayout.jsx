import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Zap, GitBranch } from 'lucide-react';

export const AuthLayout = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md font-bold text-base">
            DC
          </div>
          <span className="text-2xl font-bold text-slate-900 tracking-tight">DevCollab</span>
        </Link>
        <p className="mt-2 text-xs text-slate-500">
          Developer Collaboration & Project Management Platform
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10">
          <Outlet />
        </div>
      </div>
    </div>
  );
};
