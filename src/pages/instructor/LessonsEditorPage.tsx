import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Edit2, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';

interface CourseOption {
  CourseID: number;
  CourseName: string;
  LevelName: string;
}

interface Lesson {
  LessonID: number;
  CourseID: number;
  LessonTitle: string;
  Content: string;
  OrderIndex: number;
  DurationMinutes: number;
}

export function LessonsEditorPage() {
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number>(0);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [duration, setDuration] = useState(30);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api<{ courses: CourseOption[] }>('/instructor/courses')
      .then((d) => {
        setCourses(d.courses);
        const qCid = Number(searchParams.get('courseId'));
        const initial = d.courses.find((c) => c.CourseID === qCid) ?? d.courses[0];
        if (initial) setSelectedCourseId(initial.CourseID);
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  const loadLessons = async (cid: number) => {
    if (!cid) return;
    const d = await api<{ lessons: Lesson[] }>(`/instructor/courses/${cid}/lessons`);
    setLessons(d.lessons);
  };

  useEffect(() => {
    if (selectedCourseId) loadLessons(selectedCourseId);
  }, [selectedCourseId]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setDuration(30);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSaving(true);
    setMessage('');
    try {
      if (editingId) {
        const existing = lessons.find((l) => l.LessonID === editingId);
        await api(`/instructor/lessons/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            lessonTitle: title,
            content,
            durationMinutes: duration,
            orderIndex: existing?.OrderIndex ?? 1,
          }),
        });
        setMessage('Lesson updated successfully.');
      } else {
        await api('/instructor/lessons', {
          method: 'POST',
          body: JSON.stringify({
            courseId: selectedCourseId,
            lessonTitle: title,
            content,
            durationMinutes: duration,
          }),
        });
        setMessage('New lesson published and students notified.');
      }
      resetForm();
      await loadLessons(selectedCourseId);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lessonId: number) => {
    if (!window.confirm('Delete this lesson?')) return;
    await api(`/instructor/lessons/${lessonId}`, { method: 'DELETE' });
    if (editingId === lessonId) resetForm();
    await loadLessons(selectedCourseId);
  };

  const moveLesson = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= lessons.length) return;
    const copy = [...lessons];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setLessons(copy);
    const d = await api<{ lessons: Lesson[] }>('/instructor/lessons/reorder', {
      method: 'PATCH',
      body: JSON.stringify({
        courseId: selectedCourseId,
        orderedIds: copy.map((l) => l.LessonID),
      }),
    });
    setLessons(d.lessons);
  };

  if (loading) return <LoadingSpinner label="Loading lessons editor..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lessons Editor"
        subtitle="Create, edit, and organize sequential English lessons for your courses."
        action={
          <select
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(Number(e.target.value));
              resetForm();
            }}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800"
          >
            {courses.map((c) => (
              <option key={c.CourseID} value={c.CourseID}>
                {c.CourseName} ({c.LevelName})
              </option>
            ))}
          </select>
        }
      />

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-2 h-fit">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Lesson' : 'Add New Lesson'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                + New instead
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Lesson Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Modal Verbs for Polite Requests"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Duration (minutes)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Lesson Content</label>
              <textarea
                rows={8}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write clear explanations, dialogue examples, and practice exercises..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? 'Saving...' : editingId ? 'Save Lesson' : 'Publish Lesson'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-3 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Curriculum Sequence ({lessons.length} lessons)
            </h2>
            <span className="text-xs text-slate-400">Use arrows to reorder</span>
          </div>
          <div className="divide-y divide-slate-100">
            {lessons.map((l, idx) => (
              <div key={l.LessonID} className="p-5 hover:bg-slate-50/70">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="indigo">Lesson {idx + 1}</Badge>
                      <Badge variant="slate">{l.DurationMinutes} min</Badge>
                    </div>
                    <h3 className="mt-2 font-semibold text-slate-900">{l.LessonTitle}</h3>
                    <p className="mt-1 whitespace-pre-line text-sm text-slate-600 line-clamp-3">
                      {l.Content}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveLesson(idx, -1)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === lessons.length - 1}
                      onClick={() => moveLesson(idx, 1)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(l.LessonID);
                        setTitle(l.LessonTitle);
                        setContent(l.Content);
                        setDuration(l.DurationMinutes);
                      }}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      title="Edit"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(l.LessonID)}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {lessons.length === 0 && (
              <p className="p-8 text-center text-sm text-slate-500">
                No lessons yet for this course. Use the form to publish the first lesson.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
