import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Search, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

interface CatalogCourse {
  CourseID: number;
  CourseName: string;
  Description: string;
  LevelID: number;
  LevelName: string;
  InstructorName: string;
  LessonCount: number;
  EnrolledStudents: number;
  IsEnrolled: number;
}

interface Level {
  LevelID: number;
  LevelName: string;
}

export function BrowseCoursesPage() {
  const { refreshMe } = useAuth();
  const [courses, setCourses] = useState<CatalogCourse[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = async () => {
    const d = await api<{ courses: CatalogCourse[]; levels: Level[] }>('/student/courses');
    setCourses(d.courses);
    setLevels(d.levels);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const handleEnroll = async (courseId: number) => {
    setBusyId(courseId);
    try {
      await api(`/student/courses/${courseId}/enroll`, { method: 'POST' });
      await Promise.all([load(), refreshMe()]);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = courses.filter((c) => {
    const matchesLevel = selectedLevel === 0 || c.LevelID === selectedLevel;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.CourseName.toLowerCase().includes(q) ||
      c.Description.toLowerCase().includes(q) ||
      c.InstructorName.toLowerCase().includes(q);
    return matchesLevel && matchesSearch;
  });

  if (loading) return <LoadingSpinner label="Loading English course catalog..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Browse English Courses"
        subtitle="Explore CEFR-aligned programs and enroll in courses matched to your goals."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses or instructors..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedLevel(0)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                selectedLevel === 0
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              All Levels
            </button>
            {levels.map((lv) => (
              <button
                key={lv.LevelID}
                type="button"
                onClick={() => setSelectedLevel(lv.LevelID)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  selectedLevel === lv.LevelID
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {lv.LevelName}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((course) => {
          const enrolled = Boolean(course.IsEnrolled);
          return (
            <Card key={course.CourseID} className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="indigo">{course.LevelName}</Badge>
                  {enrolled && (
                    <Badge variant="emerald">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Enrolled
                    </Badge>
                  )}
                </div>
                <h2 className="mt-3 text-lg font-bold text-slate-900">{course.CourseName}</h2>
                <p className="mt-2 text-sm text-slate-600 line-clamp-3">{course.Description}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium text-slate-700">Instructor: {course.InstructorName}</span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5" /> {course.LessonCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {course.EnrolledStudents}
                    </span>
                  </div>
                </div>

                {enrolled ? (
                  <Link
                    to={`/student/courses/${course.CourseID}`}
                    className="block w-full rounded-lg bg-emerald-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    Open Course & Lessons →
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === course.CourseID}
                    onClick={() => handleEnroll(course.CourseID)}
                    className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {busyId === course.CourseID ? 'Enrolling...' : 'Enroll in Course'}
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
