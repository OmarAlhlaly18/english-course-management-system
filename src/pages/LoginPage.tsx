import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpenCheck, GraduationCap, Lock, Mail, Shield, Sparkles, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../lib/api';

function roleHome(role: UserRole): string {
  if (role === 'Admin') return '/admin/dashboard';
  if (role === 'Instructor') return '/instructor/dashboard';
  return '/student/dashboard';
}

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(roleHome(user.Role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (role: UserRole) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await demoLogin(role);
      navigate(roleHome(user.Role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl grid gap-6 lg:grid-cols-2 items-stretch">
        {/* Left Brand & Demo Panel */}
        <div className="rounded-2xl bg-indigo-600 p-8 text-white flex flex-col justify-between shadow-sm">
          <div>
            <div className="inline-flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 backdrop-blur-xs">
              <GraduationCap className="h-6 w-6" />
              <span className="text-sm font-semibold tracking-wide">English CMS</span>
            </div>
            <h1 className="mt-6 text-3xl font-bold tracking-tight">
              English Course Management System
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-indigo-100">
              Unified platform for administering CEFR-aligned English programs, delivering interactive
              lessons and quizzes, and tracking learner mastery.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-200">
              <Sparkles className="h-4 w-4" />
              <span>One-Click Demo Access</span>
            </div>
            <div className="grid gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo('Admin')}
                className="flex items-center justify-between rounded-xl bg-white/15 px-4 py-3 text-left transition hover:bg-white/25 cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-indigo-100" />
                  <div>
                    <p className="text-sm font-semibold">Demo Admin</p>
                    <p className="text-xs text-indigo-100">Claire Bennett • admin@ecms.edu</p>
                  </div>
                </div>
                <span className="text-xs font-semibold rounded-md bg-white/20 px-2.5 py-1">Open →</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo('Instructor')}
                className="flex items-center justify-between rounded-xl bg-white/15 px-4 py-3 text-left transition hover:bg-white/25 cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <BookOpenCheck className="h-5 w-5 text-indigo-100" />
                  <div>
                    <p className="text-sm font-semibold">Demo Instructor</p>
                    <p className="text-xs text-indigo-100">Dr. Eleanor Vance • eleanor@ecms.edu</p>
                  </div>
                </div>
                <span className="text-xs font-semibold rounded-md bg-white/20 px-2.5 py-1">Open →</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo('Student')}
                className="flex items-center justify-between rounded-xl bg-white/15 px-4 py-3 text-left transition hover:bg-white/25 cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <UserCheck className="h-5 w-5 text-indigo-100" />
                  <div>
                    <p className="text-sm font-semibold">Demo Student</p>
                    <p className="text-xs text-indigo-100">Liam Chen • liam@ecms.edu</p>
                  </div>
                </div>
                <span className="text-xs font-semibold rounded-md bg-white/20 px-2.5 py-1">Open →</span>
              </button>
            </div>
            <p className="text-[11px] text-indigo-200">
              All seeded accounts also work with password <code className="font-semibold">Password123!</code>
            </p>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xs flex flex-col justify-center">
          <h2 className="text-2xl font-bold text-slate-900">Sign in to your account</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your credentials or choose a one-click demo role on the left.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@ecms.edu"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            New student?{' '}
            <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Create a student account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
