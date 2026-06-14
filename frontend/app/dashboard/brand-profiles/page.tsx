"use client";

import { Button } from "@/components/ui/button";
import { PlusCircle, Target, Trash2, Pencil, CheckCircle, X } from "lucide-react";
import { useState, useEffect } from "react";

interface BrandProfile {
  id: string;
  name: string;
  industry: string;
  voice: string;
  targetAudience: string;
  preferredTone: string;
  createdAt: string;
}

const STORAGE_KEY = "brandProfiles";

const defaultProfiles: BrandProfile[] = [
  {
    id: "1",
    name: "SmartCopy Default",
    industry: "SaaS",
    voice: "Professional, innovative, confident, and direct.",
    targetAudience: "B2B marketers and startup founders",
    preferredTone: "Professional",
    createdAt: new Date().toISOString(),
  },
  {
    id: "2",
    name: "GenZ Marketing",
    industry: "Apparel",
    voice: "Casual, trendy, humorous, and highly engaging.",
    targetAudience: "18-25 year olds on social media",
    preferredTone: "Casual",
    createdAt: new Date().toISOString(),
  },
];

const emptyForm = {
  name: "",
  industry: "",
  voice: "",
  targetAudience: "",
  preferredTone: "",
};

export default function BrandProfiles() {
  const [profiles, setProfiles] = useState<BrandProfile[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saved, setSaved] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setProfiles(JSON.parse(stored));
      } catch {
        setProfiles(defaultProfiles);
      }
    } else {
      setProfiles(defaultProfiles);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultProfiles));
    }
  }, []);

  const persist = (updated: BrandProfile[]) => {
    setProfiles(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.voice.trim()) return;

    if (editingId) {
      // Update existing
      const updated = profiles.map((p) =>
        p.id === editingId ? { ...p, ...form } : p
      );
      persist(updated);
    } else {
      // Create new
      const newProfile: BrandProfile = {
        id: Date.now().toString(),
        ...form,
        createdAt: new Date().toISOString(),
      };
      persist([newProfile, ...profiles]);
    }

    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
    }, 1200);
  };

  const handleEdit = (profile: BrandProfile) => {
    setEditingId(profile.id);
    setForm({
      name: profile.name,
      industry: profile.industry,
      voice: profile.voice,
      targetAudience: profile.targetAudience,
      preferredTone: profile.preferredTone,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = (id: string) => {
    if (deleteConfirm === id) {
      persist(profiles.filter((p) => p.id !== id));
      setDeleteConfirm(null);
    } else {
      setDeleteConfirm(id);
      setTimeout(() => setDeleteConfirm(null), 3000);
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Brand Profiles</h1>
          <p className="text-slate-500 mt-1">
            Manage brand voices to ensure consistency across campaigns.
          </p>
        </div>
        {!showForm && (
          <Button
            onClick={() => { setShowForm(true); setEditingId(null); setForm(emptyForm); }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full px-6"
          >
            <PlusCircle className="w-4 h-4 mr-2" />
            Create Profile
          </Button>
        )}
      </div>

      {/* Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5"
        >
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">
              {editingId ? "Edit Brand Profile" : "New Brand Profile"}
            </h2>
            <button type="button" onClick={handleCancel} className="text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Brand Name <span className="text-red-500">*</span>
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Acme Corp"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Industry</label>
              <input
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. SaaS, E-commerce, Healthcare"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Target Audience</label>
              <input
                value={form.targetAudience}
                onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Startup founders, Gen Z shoppers"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Preferred Tone</label>
              <select
                value={form.preferredTone}
                onChange={(e) => setForm({ ...form, preferredTone: e.target.value })}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select a tone...</option>
                <option>Professional</option>
                <option>Casual</option>
                <option>Humorous</option>
                <option>Inspirational</option>
                <option>Urgent</option>
                <option>Empathetic</option>
                <option>Bold</option>
              </select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">
                Brand Voice Summary <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={form.voice}
                onChange={(e) => setForm({ ...form, voice: e.target.value })}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                placeholder="Describe how your brand speaks, its personality, and writing style..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={handleCancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              className={`text-white rounded-lg px-6 transition-all ${
                saved
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              {saved ? (
                <><CheckCircle className="w-4 h-4 mr-2" /> Saved!</>
              ) : (
                <>{editingId ? "Update Profile" : "Save Profile"}</>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Profiles Grid */}
      {profiles.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Target className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium">No brand profiles yet</p>
          <p className="text-sm mt-1">Click "Create Profile" to get started.</p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 rounded-lg">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg leading-tight">{profile.name}</h3>
                  <p className="text-xs text-slate-500">{profile.industry || "No industry set"}</p>
                </div>
              </div>

              {profile.targetAudience && (
                <p className="text-xs text-slate-500 mb-1">
                  🎯 <span className="font-medium">Audience:</span> {profile.targetAudience}
                </p>
              )}
              {profile.preferredTone && (
                <p className="text-xs text-slate-500 mb-2">
                  🎨 <span className="font-medium">Tone:</span> {profile.preferredTone}
                </p>
              )}

              <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">
                {profile.voice}
              </p>

              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-slate-500 hover:text-indigo-600"
                  onClick={() => handleEdit(profile)}
                >
                  <Pencil className="w-4 h-4 mr-1" /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`${
                    deleteConfirm === profile.id
                      ? "text-red-600 bg-red-50 dark:bg-red-900/20"
                      : "text-slate-400 hover:text-red-500"
                  }`}
                  onClick={() => handleDelete(profile.id)}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  {deleteConfirm === profile.id ? "Confirm?" : "Delete"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
