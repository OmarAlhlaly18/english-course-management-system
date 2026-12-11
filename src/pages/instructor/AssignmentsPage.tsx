import React, { useEffect, useState } from 'react';
import { ClipboardList, Edit2, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';

interface CourseOpt {
  CourseID: number;
  CourseName: string;
}

interface AssignmentRow {
  AssignmentID: number;
  CourseID: number;
  CourseName: string;
  Title: string;
  Description: string;
  DueDate: string;
  MaxMarks: number;
  SubmissionCount: number;
  PendingCount: number;
}

export function AssignmentsPage() {
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [courseId, setCourseId] = useState<number>(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-28');
  const [maxMarks, setMaxMarks] = useState(100);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [cRes, aRes] = await Promise.all([
      api<{ courses: CourseOpt[] }>('/instructor/courses'),
      api<{ assignments: AssignmentRow[] }>('/instructor/assignments'),
    ]);
    setCourses(cRes.courses);
    setAssignments(aRes.assignments);
    if (!courseId && cRes.courses[0]) setCourseId(cRes.courses[0].CourseID);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDueDate('2026-12-28');
    setMaxMarks(100);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api(`/instructor/assignments/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ title, description, dueDate, maxMarks }),
        });
      } else {
        await api('/instructor/assignments', {
          method: 'POST',
          body: JSON.stringify({ courseId, title, description, dueDate, maxMarks }),
        });
      }
      resetForm();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this assignment?')) return;
    await api(`/instructor/assignments/${id}`, { method: 'DELETE' });
    await load();
  };

  if (loading) return <LoadingSpinner label="Loading assignments..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments Management"
        subtitle="Create writing tasks, speaking scripts, and homework deadlines for your students."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 h-fit">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Assignment' : 'Create Assignment'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!editingId && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Course</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.CourseID} value={c.CourseID}>
                      {c.CourseName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Opinion Essay Draft"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Instructions</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe word count, grammar targets, and submission expectations..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Due Date</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Max Marks</label>
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Assignment'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4 flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Published Assignments</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {assignments.map((a) => (
              <div key={a.AssignmentID} className="p-5 hover:bg-slate-50/70">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{a.Title}</h3>
                      <Badge variant="indigo">{a.CourseName}</Badge>
                      {a.PendingCount > 0 && <Badge variant="amber">{a.PendingCount} pending review</Badge>}
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600">{a.Description}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      Due: <span className="font-medium text-slate-700">{a.DueDate}</span> • Max Marks:{' '}
                      <span className="font-medium text-slate-700">{a.MaxMarks}</span> • Total Submissions:{' '}
                      <span className="font-medium text-slate-700">{a.SubmissionCount}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(a.AssignmentID);
                        setTitle(a.Title);
                        setDescription(a.Description);
                        setDueDate(a.DueDate);
                        setMaxMarks(a.MaxMarks);
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(a.AssignmentID)}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
