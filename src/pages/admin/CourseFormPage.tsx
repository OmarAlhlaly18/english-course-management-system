import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { api, type User } from '../../lib/api';
import { Card, LoadingSpinner, PageHeader } from '../../components/ui';

interface Level {
  LevelID: number;
  LevelName: string;
}

export function CourseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [courseName, setCourseName] = useState('');
  const [description, setDescription] = useState('');
  const [levelId, setLevelId] = useState<number>(0);
  const [instructorId, setInstructorId] = useState<number>(0);
  const [levels, setLevels] = useState<Level[]>([]);
  const [instructors, setInstructors] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api<{ levels: Level[] }>('/admin/levels'),
      api<{ users: User[] }>('/admin/users?role=Instructor&status=active'),
      id ? api<{ course: { CourseName: string; Description: string; LevelID: number; InstructorID: number } }>(`/admin/courses/${id}`) : Promise.resolve(null),
    ])
      .then(([lvRes, instRes, courseRes]) => {
        setLevels(lvRes.levels);
        setInstructors(instRes.users);
        if (courseRes?.course) {
          setCourseName(courseRes.course.CourseName);
          setDescription(courseRes.course.Description);
          setLevelId(courseRes.course.LevelID);
          setInstructorId(courseRes.course.InstructorID);
        } else {
          if (lvRes.levels[0]) setLevelId(lvRes.levels[0].LevelID);
          if (instRes.users[0]) setInstructorId(instRes.users[0].UserID);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load form data.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isEdit) {
        await api(`/admin/courses/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ courseName, description, levelId, instructorId }),
        });
      } else {
        await api('/admin/courses', {
          method: 'POST',
          body: JSON.stringify({ courseName, description, levelId, instructorId }),
        });
      }
      navigate('/admin/courses');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save course.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading course form..." />;

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Course' : 'Create New Course'}
        subtitle="Configure the course title, syllabus summary, CEFR level, and assigned instructor."
        action={
          <Link
            to="/admin/courses"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Courses
          </Link>
        }
      />

      <Card className="p-6">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Course Title</label>
            <input
              type="text"
              required
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="e.g. Academic Presentation Skills"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize learning outcomes, key skills, and target audience..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Proficiency Level</label>
              <select
                value={levelId}
                onChange={(e) => setLevelId(Number(e.target.value))}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {levels.map((l) => (
                  <option key={l.LevelID} value={l.LevelID}>
                    {l.LevelName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Assigned Instructor</label>
              <select
                value={instructorId}
                onChange={(e) => setInstructorId(Number(e.target.value))}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {instructors.map((inst) => (
                  <option key={inst.UserID} value={inst.UserID}>
                    {inst.Name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Link
              to="/admin/courses"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Course'}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
