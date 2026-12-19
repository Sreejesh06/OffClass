import type React from 'react';
import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Link2, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { getHousePalette } from '@/lib/houses';
import { AestheticBackground } from '@/components/AestheticBackground';
import {
  CryptidStrobeSpinner,
  Two26ActionPill,
} from '@/components/opensourceui';
import {
  Award01Icon,
  LockKeyholeIcon,
  TrophyIcon,
  UserGroupIcon,
} from '@/components/icons/huge';

interface TagStudentOption {
  id: string;
  name: string;
  avatar?: string | null;
  house?: string;
}

const DEPARTMENT_PRESETS = [
  'CSE (Cybersecurity)',
  'CSE',
  'ECE',
  'AI & DS',
] as const;

const YEAR_PRESETS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '2025',
  '2026',
  '2027',
  '2028',
] as const;

const MAX_COVER_BYTES = 5 * 1024 * 1024;

const INPUT_CLASS =
  'w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-[#FF5400] focus-visible:ring-2 focus-visible:ring-[#FF5400]/25';

export function SpotlightCompose() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const summaryInputRef = useRef<HTMLTextAreaElement>(null);

  // Form State (API payload contract preserved verbatim)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [cashPrize, setCashPrize] = useState('');
  const [department, setDepartment] = useState('CSE (Cybersecurity)');
  const [year, setYear] = useState('');
  const [links, setLinks] = useState<{ label: string; url: string }[]>([]);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    description?: string;
  }>({});

  const [taggedStudentIds, setTaggedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [activeStudentIdx, setActiveStudentIdx] = useState(0);

  const isAuthorized = hasPermission('spotlights:manage');

  // Preserved GET /spotlights/students query
  const { data: studentsData, isLoading: isStudentsLoading } = useQuery<
    TagStudentOption[]
  >({
    queryKey: ['students-for-tagging'],
    queryFn: async () => {
      const res = await api.get('/spotlights/students');
      return res.data.students || [];
    },
    enabled: isAuthorized,
    retry: 1,
  });

  // Preserved POST /spotlights mutation
  const postMutation = useMutation({
    mutationFn: async () => {
      await api.post('/spotlights', {
        title: title.trim(),
        description: description.trim(),
        image,
        cashPrize: cashPrize.trim(),
        department: department.trim(),
        year: year.trim(),
        links,
        taggedStudentIds,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['spotlights'] }),
        queryClient.invalidateQueries({ queryKey: ['hero-hall-of-fame'] }),
      ]);
      navigate('/hall-of-fame');
    },
  });

  // Preserved Canvas JPEG compression (max 1200px width, 0.8 quality) with MIME/size/error guards
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageError('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setImageError('Cover photo must be 5 MB or smaller.');
      return;
    }

    setImageError(null);
    const reader = new FileReader();
    reader.onerror = () => {
      setImageError('Could not read that image file. Try another photo.');
    };
    reader.onload = (ev) => {
      const img = new window.Image();
      img.onerror = () => {
        setImageError('That file could not be decoded as an image.');
      };
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1200;
        let width = img.width;
        let height = img.height;
        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        setImage(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const addLink = () => {
    const cleanLabel = newLinkLabel.trim();
    const cleanUrl = newLinkUrl.trim();
    if (!cleanLabel) {
      setLinkError('Enter a short label for this proof link (e.g. GitHub Repository).');
      return;
    }
    if (!cleanUrl) {
      setLinkError('Enter a full URL starting with https:// or http://.');
      return;
    }
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setLinkError('Proof links must start with https:// or http://.');
        return;
      }
    } catch {
      setLinkError('Enter a valid URL starting with https:// or http://.');
      return;
    }

    setLinkError(null);
    setLinks((prev) => [...prev, { label: cleanLabel, url: cleanUrl }]);
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errors: { title?: string; description?: string } = {};
    if (!title.trim()) {
      errors.title = 'Enter a highlight title.';
    }
    if (!description.trim()) {
      errors.description = 'Add a short summary of the achievement.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.title) titleInputRef.current?.focus();
      else if (errors.description) summaryInputRef.current?.focus();
      return;
    }

    setFieldErrors({});
    postMutation.mutate();
  };

  // Unauthorized Fallback
  if (!isAuthorized) {
    return (
      <div className="mx-auto my-12 max-w-lg px-4 font-sans">
        <div className="overflow-hidden rounded-[28px] border border-border bg-card text-center shadow-sm">
          <div className="relative overflow-hidden border-b border-white/10 bg-[#0B0A09] px-8 py-8 text-[#F4EFEA]">
            <AestheticBackground variant="hero" />
            <div className="relative z-10 flex flex-col items-center">
              <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.08] text-[#FF7A38]">
                <LockKeyholeIcon size={22} />
              </span>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
                Faculty &amp; Admin Access Required
              </span>
              <h1 className="mt-2 font-display-condensed text-4xl font-bold text-[#F4EFEA]">
                Publishing <span className="italic text-[#F4EFEA]/85">restricted</span>.
              </h1>
            </div>
          </div>
          <div className="p-8">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Only faculty and department admins can add highlights to the Hall of Fame.
            </p>
            <div className="mt-6">
              <Two26ActionPill to="/hall-of-fame" variant="ink" size="md">
                Back to Hall of Fame
              </Two26ActionPill>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const matchingStudents =
    studentSearch.trim() && studentsData
      ? studentsData
          .filter(
            (s) =>
              s.name.toLowerCase().includes(studentSearch.toLowerCase()) &&
              !taggedStudentIds.includes(s.id)
          )
          .slice(0, 8)
      : [];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-4 font-sans sm:px-6 md:py-8">
      <Link
        to="/hall-of-fame"
        className="inline-flex min-h-9 w-fit items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/30 hover-fine:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        <span>Back to Hall of Fame</span>
      </Link>

      <div className="overflow-hidden rounded-[28px] border border-border bg-card text-card-foreground shadow-[0_14px_38px_-18px_rgba(13,13,13,0.12)]">
        {/* Architectural Obsidian Editorial Header */}
        <header className="relative overflow-hidden border-b border-white/10 bg-[#0B0A09] px-6 py-8 text-[#F4EFEA] sm:px-10 sm:py-10">
          <AestheticBackground variant="hero" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/72 via-[#0B0A09]/38 to-transparent"
          />
          <div className="relative z-10 space-y-3">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
              <TrophyIcon size={14} className="text-[#FF7A38]" />
              SECE Cybersecurity &middot; Hall of Fame
            </span>
            <h1 className="font-display-condensed text-4xl sm:text-5xl font-bold leading-[1.0] tracking-[-0.024em] text-[#F4EFEA]">
              Add a Hall of Fame <span className="italic text-[#F4EFEA]/85">highlight</span>.
            </h1>
            <p className="max-w-[58ch] text-sm sm:text-base leading-relaxed text-[#D6CFC7]">
              Share a CTF placement, hackathon win, or research project on the Hall of Fame and tag participating student profiles.
            </p>
          </div>
        </header>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="space-y-6 p-6 sm:p-10">
          {/* Headline */}
          <div className="space-y-2">
            <label
              htmlFor="spotlight-title"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-foreground"
            >
              Highlight title <span className="text-[#FF5400]">*</span>
            </label>
            <input
              ref={titleInputRef}
              id="spotlight-title"
              name="title"
              type="text"
              required
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.title) || undefined}
              placeholder="e.g. 1st Place at Smart India Hackathon · Hardware Security"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
              onBlur={() => {
                if (!title.trim()) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    title: 'Enter a highlight title.',
                  }));
                }
              }}
              className={`${INPUT_CLASS} py-3 text-base font-semibold`}
            />
            {fieldErrors.title ? (
              <p className="text-xs font-medium text-destructive">{fieldErrors.title}</p>
            ) : null}
          </div>

          {/* Metadata Trio */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="spotlight-prize"
                className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                <Award01Icon size={13} className="text-[#FF5400]" />
                <span>Prize / Recognition</span>
              </label>
              <input
                id="spotlight-prize"
                name="cashPrize"
                type="text"
                placeholder="e.g. ₹1,00,000"
                value={cashPrize}
                onChange={(e) => setCashPrize(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="spotlight-dept"
                className="block font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Department
              </label>
              <input
                id="spotlight-dept"
                name="department"
                type="text"
                placeholder="e.g. CSE (Cybersecurity)"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={INPUT_CLASS}
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DEPARTMENT_PRESETS.map((preset) => {
                  const active = department.trim() === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDepartment(preset)}
                      className={`inline-flex min-h-7 cursor-pointer items-center rounded-full border px-2.5 font-mono text-[10px] font-semibold transition-colors ${
                        active
                          ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                          : 'border-border bg-secondary/45 text-muted-foreground hover-fine:hover:text-foreground'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="spotlight-year"
                className="block font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Batch / Academic Year
              </label>
              <input
                id="spotlight-year"
                name="year"
                type="text"
                placeholder="e.g. 3rd Year • 2026"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {YEAR_PRESETS.map((preset) => {
                  const active = year.trim() === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setYear(preset)}
                      className={`inline-flex min-h-7 cursor-pointer items-center rounded-full border px-2.5 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                        active
                          ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                          : 'border-border bg-secondary/45 text-muted-foreground hover-fine:hover:text-foreground'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Achievement Summary */}
          <div className="space-y-2">
            <label
              htmlFor="spotlight-summary"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-foreground"
            >
              Achievement Summary <span className="text-[#FF5400]">*</span>
            </label>
            <textarea
              ref={summaryInputRef}
              id="spotlight-summary"
              name="description"
              required
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.description) || undefined}
              placeholder="Summarize the competition format, problem solved, technical approach, and outcome..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              onBlur={() => {
                if (!description.trim()) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    description: 'Add a short summary of the achievement.',
                  }));
                }
              }}
              className={`${INPUT_CLASS} min-h-[156px] resize-y leading-relaxed`}
            />
            {fieldErrors.description ? (
              <p className="text-xs font-medium text-destructive">{fieldErrors.description}</p>
            ) : null}
          </div>

          {/* Students Recognized Tagging */}
          <div className="space-y-3 rounded-2xl border border-border bg-secondary/35 p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <label
                  htmlFor="spotlight-student-search"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-foreground"
                >
                  <UserGroupIcon size={14} className="text-[#FF5400]" />
                  <span>Students Recognized</span>
                </label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Tag students so visitors can open their student profiles.
                </p>
              </div>
              <span className="rounded-full border border-border bg-card px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tabular-nums">
                {taggedStudentIds.length} tagged
              </span>
            </div>

            {taggedStudentIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {taggedStudentIds.map((id) => {
                  const student = studentsData?.find((item) => item.id === id);
                  if (!student) return null;
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-1 pl-2.5 text-xs font-semibold text-foreground"
                    >
                      {student.avatar ? (
                        <img
                          src={student.avatar}
                          alt=""
                          className="size-4 rounded-full object-cover"
                        />
                      ) : (
                        <span className="inline-flex size-4 items-center justify-center rounded-full bg-secondary font-mono text-[9px] font-bold">
                          {student.name.charAt(0)}
                        </span>
                      )}
                      <span>{student.name}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${student.name}`}
                        onClick={() =>
                          setTaggedStudentIds((prev) =>
                            prev.filter((existingId) => existingId !== id)
                          )
                        }
                        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-destructive/15 hover-fine:hover:text-destructive"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="relative max-w-md">
              <input
                id="spotlight-student-search"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={studentSearch.trim().length > 0}
                aria-controls="spotlight-student-listbox"
                placeholder="Search students by name..."
                value={studentSearch}
                onChange={(e) => {
                  setStudentSearch(e.target.value);
                  setActiveStudentIdx(0);
                }}
                onKeyDown={(e) => {
                  if (!studentSearch.trim()) return;
                  if (e.key === 'ArrowDown' && matchingStudents.length > 0) {
                    e.preventDefault();
                    setActiveStudentIdx((idx) => (idx + 1) % matchingStudents.length);
                  } else if (e.key === 'ArrowUp' && matchingStudents.length > 0) {
                    e.preventDefault();
                    setActiveStudentIdx(
                      (idx) => (idx - 1 + matchingStudents.length) % matchingStudents.length
                    );
                  } else if (e.key === 'Enter' && matchingStudents[activeStudentIdx]) {
                    e.preventDefault();
                    const picked = matchingStudents[activeStudentIdx];
                    setTaggedStudentIds((prev) => [...prev, picked.id]);
                    setStudentSearch('');
                    setActiveStudentIdx(0);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setStudentSearch('');
                  }
                }}
                className={INPUT_CLASS}
              />

              {studentSearch.trim().length > 0 && (
                <div
                  id="spotlight-student-listbox"
                  role="listbox"
                  className="absolute right-0 left-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-border bg-card shadow-lg"
                >
                  {isStudentsLoading ? (
                    <div className="flex items-center gap-2 px-4 py-3 font-mono text-xs text-muted-foreground">
                      <CryptidStrobeSpinner
                        size={13}
                        className="text-[#FF5400]"
                        aria-hidden
                      />
                      <span>Loading students…</span>
                    </div>
                  ) : matchingStudents.length > 0 ? (
                    matchingStudents.map((student, idx) => {
                      const housePalette = getHousePalette(student.house);
                      const isActiveOption = idx === activeStudentIdx;
                      return (
                        <button
                          key={student.id}
                          type="button"
                          role="option"
                          aria-selected={isActiveOption}
                          onMouseEnter={() => setActiveStudentIdx(idx)}
                          onClick={() => {
                            setTaggedStudentIds((prev) => [...prev, student.id]);
                            setStudentSearch('');
                            setActiveStudentIdx(0);
                          }}
                          className={`flex w-full cursor-pointer items-center gap-3 border-b border-border/60 px-4 py-2.5 text-left transition-colors duration-150 ease-[var(--ease-out)] last:border-b-0 ${
                            isActiveOption
                              ? 'bg-secondary/80'
                              : 'hover-fine:hover:bg-secondary/65'
                          }`}
                        >
                          {student.avatar ? (
                            <img
                              src={student.avatar}
                              alt=""
                              className="size-7 rounded-full object-cover"
                            />
                          ) : (
                            <span className="inline-flex size-7 items-center justify-center rounded-full bg-secondary font-mono text-xs font-bold">
                              {student.name.charAt(0)}
                            </span>
                          )}
                          <span className="text-sm font-semibold text-foreground">
                            {student.name}
                          </span>
                          {student.house && (
                            <span
                              style={
                                housePalette
                                  ? {
                                      borderColor: housePalette.border,
                                      backgroundColor: housePalette.surface,
                                      color: housePalette.color,
                                    }
                                  : undefined
                              }
                              className="ml-auto rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-muted-foreground"
                            >
                              {housePalette ? housePalette.shortName : student.house}
                            </span>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <p className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      No matching students.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* External Proof Links Builder */}
          <div className="space-y-3 rounded-2xl border border-border bg-secondary/35 p-5">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                <Link2 className="size-3.5 text-[#FF5400]" />
                <span>External Proof Links (Optional)</span>
              </span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Attach GitHub repositories, CTFtime scoreboards, writeups, or official announcements.
              </p>
            </div>

            {links.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {links.map((link, idx) => (
                  <span
                    key={`${idx}-${link.url}`}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-1 pl-3 text-xs font-semibold text-foreground"
                  >
                    <Link2 className="size-3 text-[#FF5400]" />
                    <span>{link.label}</span>
                    <button
                      type="button"
                      aria-label={`Remove link ${link.label}`}
                      onClick={() =>
                        setLinks((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-destructive/15 hover-fine:hover:text-destructive"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2.5 md:flex-row md:items-end">
              <div className="space-y-1 md:w-2/5">
                <label
                  htmlFor="spotlight-link-label"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Link label
                </label>
                <input
                  id="spotlight-link-label"
                  type="text"
                  placeholder="e.g. GitHub Repository"
                  value={newLinkLabel}
                  onChange={(e) => {
                    setNewLinkLabel(e.target.value);
                    if (linkError) setLinkError(null);
                  }}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex flex-1 flex-col gap-1">
                <label
                  htmlFor="spotlight-link-url"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  URL
                </label>
                <div className="flex gap-2">
                  <input
                    id="spotlight-link-url"
                    type="url"
                    placeholder="https://..."
                    value={newLinkUrl}
                    onChange={(e) => {
                      setNewLinkUrl(e.target.value);
                      if (linkError) setLinkError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addLink();
                      }
                    }}
                    className={`${INPUT_CLASS} flex-1 font-mono text-xs`}
                  />
                  <button
                    type="button"
                    onClick={addLink}
                    className="min-h-10 shrink-0 cursor-pointer rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-white transition-[opacity,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.97] dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                  >
                    Add link
                  </button>
                </div>
              </div>
            </div>
            {linkError ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {linkError}
              </p>
            ) : null}
          </div>

          {/* Cover Photograph */}
          <div className="space-y-2.5">
            <label
              htmlFor="spotlight-cover-file"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-foreground"
            >
              Cover photo (optional)
            </label>

            {image ? (
              <div className="relative max-w-xl overflow-hidden rounded-2xl border border-border bg-secondary">
                <img
                  src={image}
                  alt="Highlight cover preview"
                  className="max-h-80 w-full object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove uploaded image"
                  onClick={() => setImage(null)}
                  className="absolute top-3 right-3 inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-[#0A0A0A]/80 text-white backdrop-blur-sm transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border bg-secondary/30 px-6 py-8 text-sm font-semibold text-muted-foreground transition-[border-color,color,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary/60 hover-fine:hover:text-foreground md:w-fit"
              >
                <ImagePlus className="size-5 text-[#FF5400]" />
                <span>Upload cover photo (max 5 MB)</span>
              </button>
            )}

            <input
              id="spotlight-cover-file"
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleImageUpload}
              className="hidden"
            />
            {imageError ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {imageError}
              </p>
            ) : null}
          </div>

          {postMutation.isError && (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
            >
              Could not publish highlight. Check the required fields and try again.
            </div>
          )}

          {/* Submit Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
            <span className="font-mono text-xs text-muted-foreground">
              Required: Highlight title and Achievement Summary
            </span>

            <Two26ActionPill
              type="submit"
              variant="vermilion"
              size="lg"
              loading={postMutation.isPending}
              disabled={postMutation.isPending}
            >
              {postMutation.isPending
                ? 'Publishing highlight…'
                : 'Publish highlight'}
            </Two26ActionPill>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SpotlightCompose;
