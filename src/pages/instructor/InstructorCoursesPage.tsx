import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarCheck, PenSquare, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, LoadingSpinner, PageHeader, ProgressBar } from '../../components/ui';

interface StudentProgress {
  UserID: number;
  Name: string;
  Email: string;
  EnrollmentDate: string;
  completedLessons: number;
  progressPct: number;
  avgGrade: number | null;
  attendancePct: number;
}

interface InstructorCourse {
  CourseID: number;
  CourseName: string;
  Description: string;
  LevelName: string;
  EnrolledCount: number;
  LessonCount: number;
  students: StudentProgress[];
}

export function InstructorCoursesPage() {
  const [courses, setCourses] = useState<InstructorCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ courses: InstructorCourse[] }>('/instructor/courses')
      .then((d) => setCourses(d.courses))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading your courses..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Courses & Student Progress"
        subtitle="Monitor lesson completion, grade averages, and attendance across your assigned courses."
      />

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No assigned courses yet"
          description="Ask an administrator to assign an English course to your instructor account."
        />
      ) : (
        <div className="space-y-6">
          {courses.map((course) => (
            <Card key={course.CourseID} className="overflow-hidden">
              <div className="flex flex-col gap-4 border-b border-slate-100 bg-slate-50/60 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{course.CourseName}</h2>
                    <Badge variant="indigo">{course.LevelName}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{course.Description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/instructor/lessons?courseId=${course.CourseID}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <PenSquare className="h-3.5 w-3.5" />
                    Lessons ({course.LessonCount})
                  </Link>
                  <Link
                    to={`/instructor/attendance?courseId=${course.CourseID}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" />
                    Take Attendance
                  </Link>
                </div>
              </div>

              <div className="p-6">
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Users className="h-4 w-4" />
                  <span>Enrolled Students ({course.students.length})</span>
                </div>

                {course.students.length === 0 ? (
                  <p className="text-sm text-slate-500">No students have enrolled in this course yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
                          <th className="pb-2.5 pr-4">Student</th>
                          <th className="pb-2.5 pr-4">Lesson Progress</th>
                          <th className="pb-2.5 pr-4 text-right">Avg Grade</th>
                          <th className="pb-2.5 text-right">Attendance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {course.students.map((st) => (
                          <tr key={st.UserID}>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">{st.Name}</p>
                              <p className="text-xs text-slate-500">{st.Email}</p>
                            </td>
                            <td className="py-3 pr-4 min-w-[180px]">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-slate-600">
                                  {st.completedLessons}/{course.LessonCount} lessons
                                </span>
                                <span className="font-semibold text-slate-900">{st.progressPct}%</span>
                              </div>
                              <ProgressBar value={st.progressPct} color="indigo" />
                            </td>
                            <td className="py-3 pr-4 text-right">
                              {st.avgGrade !== null ? (
                                <Badge variant={st.avgGrade >= 80 ? 'emerald' : 'amber'}>{st.avgGrade}%</Badge>
                              ) : (
                                <span className="text-xs text-slate-400">No grades</span>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <Badge variant={st.attendancePct >= 85 ? 'emerald' : 'amber'}>
                                {st.attendancePct}%
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
