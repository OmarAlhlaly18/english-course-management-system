import React, { useEffect, useState } from 'react';
import { Edit2, Layers, Plus, Save, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';

interface LevelRow {
  LevelID: number;
  LevelName: string;
  Description: string;
  SortOrder: number;
  CourseCount: number;
}

export function LevelsPage() {
  const [levels, setLevels] = useState<LevelRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [levelName, setLevelName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(1);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    api<{ levels: LevelRow[] }>('/admin/levels')
      .then((d) => {
        setLevels(d.levels);
        if (!editingId) setSortOrder(d.levels.length + 1);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setLevelName('');
    setDescription('');
    setSortOrder(levels.length + 1);
    setError('');
  };

  const startEdit = (lv: LevelRow) => {
    setEditingId(lv.LevelID);
    setLevelName(lv.LevelName);
    setDescription(lv.Description);
    setSortOrder(lv.SortOrder);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingId) {
        await api(`/admin/levels/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ levelName, description, sortOrder }),
        });
      } else {
        await api('/admin/levels', {
          method: 'POST',
          body: JSON.stringify({ levelName, description, sortOrder }),
        });
      }
      resetForm();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save level.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lv: LevelRow) => {
    setError('');
    try {
      await api(`/admin/levels/${lv.LevelID}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete level.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Course Levels"
        subtitle="Organize CEFR proficiency tiers used across the English curriculum."
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1 h-fit">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Level' : 'Add Proficiency Level'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Level Name</label>
              <input
                type="text"
                required
                value={levelName}
                onChange={(e) => setLevelName(e.target.value)}
                placeholder="e.g. Proficiency (C2)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Target learner competencies..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Display Order</label>
              <input
                type="number"
                min={1}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? 'Saving...' : editingId ? 'Update Level' : 'Add Level'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden">
          {loading ? (
            <LoadingSpinner label="Loading levels..." />
          ) : (
            <div className="divide-y divide-slate-100">
              {levels.map((lv) => (
                <div key={lv.LevelID} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 hover:bg-slate-50/70">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-900">{lv.LevelName}</h3>
                        <Badge variant="slate">Order #{lv.SortOrder}</Badge>
                        <Badge variant="indigo">{lv.CourseCount} courses</Badge>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">{lv.Description || 'No description provided.'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(lv)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(lv)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
