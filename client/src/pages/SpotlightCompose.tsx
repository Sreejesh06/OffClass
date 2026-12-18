import type React from 'react';
import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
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

const INPUT_CLASS =
  'w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-[#FF5400] focus-visible:ring-2 focus-visible:ring-[#FF5400]/25';

export function SpotlightCompose() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State (100% preserved)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [cashPrize, setCashPrize] = useState('');
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState('');
  const [links, setLinks] = useState<{ label: string; url: string }[]>([]);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  const [taggedStudentIds, setTaggedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');

  const isAuthorized = user?.role === 'ADMIN' || user?.role === 'TEACHER';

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
        title,
        description,
        image,
        cashPrize,
        department,
        year,
        links,
        taggedStudentIds,
      });
    },
    onSuccess: () => {
      navigate('/hall-of-fame');
    },
  });

  // Preserved Canvas JPEG compression (max 1200px width, 0.8 quality)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new window.Image();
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
    if (cleanLabel && cleanUrl) {
      setLinks((prev) => [...prev, { label: cleanLabel, url: cleanUrl }]);
      setNewLinkLabel('');
      setNewLinkUrl('');
    }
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
              Only verified teachers and department administrators can publish official spotlight entries to the Hall of Fame.
            </p>
            <div className="mt-6">
              <Two26ActionPill to="/hall-of-fame" variant="ink" size="md">
                Back to Spotlight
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
        className="inline-flex w-fit items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        <span>Back to Department Spotlight</span>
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
              SECE Cybersecurity &middot; Hall of Fame Editorial
            </span>
            <h1 className="font-display-condensed text-4xl sm:text-5xl font-bold leading-[1.0] tracking-[-0.024em] text-[#F4EFEA]">
              Publish a department <span className="italic text-[#F4EFEA]/85">victory</span>.
            </h1>
            <p className="max-w-[58ch] text-sm sm:text-base leading-relaxed text-[#D6CFC7]">
              Record a major CTF placement, hackathon win, or research milestone on the public Hall of Fame and link participating student dossiers.
            </p>
          </div>
        </header>

        {/* Form Body */}
        <div className="space-y-6 p-6 sm:p-10">
          {/* Headline */}
          <div className="space-y-2">
            <label
              htmlFor="spotlight-title"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-foreground"
            >
              Victory Headline <span className="text-[#FF5400]">*</span>
            </label>
            <input
              id="spotlight-title"
              type="text"
              placeholder="e.g. 1st Place at Smart India Hackathon — Hardware Security Track"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`${INPUT_CLASS} py-3 text-base font-semibold`}
            />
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
                type="text"
                placeholder="e.g. CSE (Cybersecurity)"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={INPUT_CLASS}
              />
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
                type="text"
                placeholder="e.g. 3rd Year • 2026"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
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
              id="spotlight-summary"
              placeholder="Summarize the competition format, problem solved, technical approach, and outcome..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${INPUT_CLASS} min-h-[156px] resize-y leading-relaxed`}
            />
          </div>

          {/* Students Recognized Tagging */}
          <div className="space-y-3 rounded-2xl border border-border bg-secondary/35 p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                  <UserGroupIcon size={14} className="text-[#FF5400]" />
                  <span>Students Recognized</span>
                </span>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Link student profiles so visitors can jump straight to their dossiers.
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
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-2 pl-2.5 text-xs font-semibold text-foreground"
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
                        className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-destructive/15 hover-fine:hover:text-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="relative max-w-md">
              <input
                type="text"
                placeholder="Search students by name..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className={INPUT_CLASS}
              />

              {studentSearch.trim().length > 0 && (
                <div className="absolute right-0 left-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-border bg-card shadow-lg">
                  {isStudentsLoading ? (
                    <div className="flex items-center gap-2 px-4 py-3 font-mono text-xs text-muted-foreground">
                      <CryptidStrobeSpinner
                        size={13}
                        className="text-[#FF5400]"
                        aria-hidden
                      />
                      <span>Loading student roster…</span>
                    </div>
                  ) : matchingStudents.length > 0 ? (
                    matchingStudents.map((student) => {
                      const housePalette = getHousePalette(student.house);
                      return (
                        <button
                          key={student.id}
                          type="button"
                          onClick={() => {
                            setTaggedStudentIds((prev) => [...prev, student.id]);
                            setStudentSearch('');
                          }}
                          className="flex w-full cursor-pointer items-center gap-3 border-b border-border/60 px-4 py-2.5 text-left transition-colors duration-150 ease-[var(--ease-out)] last:border-b-0 hover-fine:hover:bg-secondary/65"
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
                      No matching untagged students found.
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
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-2 pl-3 text-xs font-semibold text-foreground"
                  >
                    <Link2 className="size-3 text-[#FF5400]" />
                    <span>{link.label}</span>
                    <button
                      type="button"
                      aria-label={`Remove link ${link.label}`}
                      onClick={() =>
                        setLinks((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-destructive/15 hover-fine:hover:text-destructive"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2.5 md:flex-row">
              <input
                type="text"
                placeholder="Label (e.g. GitHub Repository)"
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                className={`${INPUT_CLASS} md:w-2/5`}
              />
              <div className="flex flex-1 gap-2">
                <input
                  type="url"
                  placeholder="https://..."
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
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
                  disabled={!newLinkLabel.trim() || !newLinkUrl.trim()}
                  className="shrink-0 cursor-pointer rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-white transition-[opacity,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                >
                  Add link
                </button>
              </div>
            </div>
          </div>

          {/* Cover Photograph */}
          <div className="space-y-2.5">
            <label className="block font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
              Cover Photograph (Optional • Auto-compressed JPEG)
            </label>

            {image ? (
              <div className="relative max-w-xl overflow-hidden rounded-2xl border border-border bg-secondary">
                <img
                  src={image}
                  alt="Spotlight cover preview"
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
                <span>Select cover image (resized up to 1200px)</span>
              </button>
            )}

            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleImageUpload}
              className="hidden"
            />
          </div>

          {postMutation.isError && (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
            >
              Failed to publish spotlight highlight. Please verify the fields and try again.
            </div>
          )}

          {/* Submit Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
            <span className="font-mono text-xs text-muted-foreground">
              Required: Headline and Achievement Summary
            </span>

            <Two26ActionPill
              type="button"
              variant="vermilion"
              size="lg"
              loading={postMutation.isPending}
              disabled={!title.trim() || !description.trim()}
              onClick={() => postMutation.mutate()}
            >
              {postMutation.isPending
                ? 'Publishing highlight…'
                : 'Publish to Spotlight'}
            </Two26ActionPill>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SpotlightCompose;
