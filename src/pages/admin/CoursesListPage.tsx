import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';

interface AdminCourse {
  CourseID: number;
  CourseName: string;
  Description: string;
  LevelName: string;
  InstructorName: string;
  EnrolledCount: number;
  LessonCount: number;
}

export function CoursesListPage() {
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api<{ courses: AdminCourse[] }>('/admin/courses')
      .then((d) => setCourses(d.courses))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load courses.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (course: AdminCourse) => {
    if (!window.confirm(`Delete "${course.CourseName}"? This also removes its lessons and enrollments.`)) {
      return;
    }
    try {
      await api(`/admin/courses/${course.CourseID}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courses Management"
        subtitle="Manage all English courses, assign proficiency levels, and designate instructors."
        action={
          <Link
            to="/admin/courses/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Course
          </Link>
        }
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading courses..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Course</th>
                  <th className="px-5 py-3.5">Level</th>
                  <th className="px-5 py-3.5">Instructor</th>
                  <th className="px-5 py-3.5 text-center">Lessons</th>
                  <th className="px-5 py-3.5 text-center">Enrolled</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((c) => (
                  <tr key={c.CourseID} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 max-w-md">
                      <p className="font-semibold text-slate-900">{c.CourseName}</p>
                      <p className="text-xs text-slate-500 line-clamp-1">{c.Description}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="indigo">{c.LevelName}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{c.InstructorName}</td>
                    <td className="px-5 py-3.5 text-center font-medium text-slate-700">{c.LessonCount}</td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge variant="emerald">{c.EnrolledCount}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/admin/courses/${c.CourseID}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
