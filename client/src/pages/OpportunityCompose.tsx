import { useMemo, useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Image as ImageIcon,
  Link2,
  Send,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Compass01Icon } from '@/components/icons/huge';
import { AestheticBackground } from '@/components/AestheticBackground';
import { Two26ActionPill } from '@/components/opensourceui';
import { HOUSE_PALETTE } from '@/lib/houses';
import { api } from '../lib/api';
import type { House, OpportunityType } from 'shared';
import { cn } from '../lib/utils';

const OPPORTUNITY_TYPES: { value: OpportunityType; label: string }[] = [
  { value: 'BUG_BOUNTY', label: 'Bug bounty' },
  { value: 'HACKATHON', label: 'Hackathon' },
  { value: 'CTF', label: 'CTF' },
  { value: 'INTERNSHIP', label: 'Internship / placement' },
  { value: 'WORKSHOP', label: 'Workshop / training' },
  { value: 'CERT_DISCOUNT', label: 'Cert discount / voucher' },
  { value: 'OTHER', label: 'Other' },
];

const ALL_HOUSES: House[] = ['RED', 'BLUE', 'GREEN', 'PURPLE'];
const MAX_COVER_BYTES = 5 * 1024 * 1024;

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysYmd(days: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return toLocalYmd(d);
}

function addMonthsYmd(months: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setMonth(d.getMonth() + months);
  return toLocalYmd(d);
}

function formatDeadlinePreview(ymd: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  if (Number.isNaN(target.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  const formatted = target.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  if (diffDays < 0) return `Date is in the past (${formatted})`;
  if (diffDays === 0) return `Closes today · ${formatted}`;
  if (diffDays === 1) return `Closes tomorrow · ${formatted}`;
  return `Closes in ${diffDays} days · ${formatted}`;
}

type FieldErrors = {
  title?: string;
  description?: string;
  externalUrl?: string;
  deadline?: string;
  image?: string;
};

export function OpportunityCompose() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [type, setType] = useState<OpportunityType>('CTF');
  const [targetHouses, setTargetHouses] = useState<Set<House>>(
    new Set(ALL_HOUSES),
  );
  const [houseHint, setHouseHint] = useState('');
  const [deadline, setDeadline] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [image, setImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const descriptionInputRef = useRef<HTMLTextAreaElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const deadlineInputRef = useRef<HTMLInputElement>(null);

  const todayYmd = useMemo(() => toLocalYmd(new Date()), []);
  const deadlinePresets = useMemo(
    () => [
      { label: '+3 days', value: addDaysYmd(3) },
      { label: '+1 week', value: addDaysYmd(7) },
      { label: '+2 weeks', value: addDaysYmd(14) },
      { label: '+1 month', value: addMonthsYmd(1) },
    ],
    [],
  );
  const deadlinePreview = useMemo(
    () => (deadline ? formatDeadlinePreview(deadline) : null),
    [deadline],
  );

  const createMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      description: string;
      externalUrl: string;
      type: OpportunityType;
      image: string | null;
      targetHouses: House[];
      deadline: string | null;
    }) => {
      const res = await api.post('/opportunities', payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      navigate('/opportunities');
    },
    onError: (err: unknown) => {
      const msg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { error?: string } } }).response?.data?.error === 'string'
          ? (err as { response: { data: { error: string } } }).response.data.error
          : 'Could not post opportunity. Check required fields and try again.';
      setError(msg);
    },
  });

  const validateUrl = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return 'Add the registration or official event link.';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return 'URL must start with https:// or http://.';
      }
      return undefined;
    } catch {
      return 'Enter a full URL starting with https:// (e.g. https://ctftime.org/).';
    }
  };

  const validateDeadline = (value: string): string | undefined => {
    if (!value) return undefined;
    if (value < todayYmd) {
      return 'Deadline cannot be in the past. Choose today or a future date.';
    }
    return undefined;
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Please choose an image file (JPG, PNG, or WebP).',
      }));
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Cover image must be 5 MB or smaller.',
      }));
      return;
    }

    setFieldErrors((prev) => ({ ...prev, image: undefined }));
    const reader = new FileReader();
    reader.onerror = () => {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Could not read that file. Try another image.',
      }));
    };
    reader.onload = (ev) => {
      const img = new window.Image();
      img.onerror = () => {
        setFieldErrors((prev) => ({
          ...prev,
          image: 'That file could not be decoded as an image.',
        }));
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

  const toggleHouse = (house: House) => {
    const next = new Set(targetHouses);
    if (next.has(house)) next.delete(house);
    else next.add(house);

    if (next.size === 0) {
      setHouseHint('Keep at least one target house selected.');
      return;
    }
    setHouseHint('');
    setTargetHouses(next);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const nextErrors: FieldErrors = {};
    if (!title.trim()) {
      nextErrors.title = 'Enter a clear title for this opportunity.';
    }
    if (!description.trim()) {
      nextErrors.description = 'Add scope, eligibility, or team notes.';
    }
    const urlError = validateUrl(externalUrl);
    if (urlError) nextErrors.externalUrl = urlError;
    const deadlineError = validateDeadline(deadline);
    if (deadlineError) nextErrors.deadline = deadlineError;

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...nextErrors }));
      if (nextErrors.title) titleInputRef.current?.focus();
      else if (nextErrors.description) descriptionInputRef.current?.focus();
      else if (nextErrors.externalUrl) urlInputRef.current?.focus();
      else if (nextErrors.deadline) deadlineInputRef.current?.focus();
      return;
    }

    setFieldErrors({});
    createMutation.mutate({
      title: title.trim(),
      description: description.trim(),
      externalUrl: externalUrl.trim(),
      type,
      image,
      targetHouses: Array.from(targetHouses),
      deadline: deadline ? new Date(`${deadline}T23:59:59`).toISOString() : null,
    });
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20';

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6 font-sans">
      <button
        type="button"
        onClick={() => navigate('/opportunities')}
        className="inline-flex min-h-9 w-fit cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 font-mono text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
      >
        <ArrowLeft size={14} />
        <span>Back to opportunities</span>
      </button>

      <div className="overflow-hidden rounded-[28px] border border-border bg-card text-card-foreground">
        {/* Architectural Obsidian Header */}
        <header className="relative overflow-hidden border-b border-white/10 bg-[#0B0A09] px-6 py-7 text-[#F4EFEA] sm:px-8 sm:py-9">
          <AestheticBackground variant="hero" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/72 via-[#0B0A09]/38 to-transparent"
          />
          <div className="relative z-10 space-y-3">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
              <Compass01Icon size={14} className="text-[#FF7A38]" />
              SECE Cybersecurity &middot; Opportunities
            </span>
            <h1 className="font-display-condensed text-3xl sm:text-4xl font-bold tracking-[-0.024em] text-[#F4EFEA] leading-[1.02]">
              Post an <span className="italic text-[#F4EFEA]/85">opportunity</span>.
            </h1>
            <p className="max-w-[56ch] text-sm text-[#D6CFC7] leading-relaxed">
              Share a CTF, bug bounty, internship, or workshop with the department.
            </p>
          </div>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-6 sm:p-8 flex flex-col gap-6"
        >

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-house-red/25 bg-house-red/10 p-3.5 text-xs font-medium text-house-red"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Title */}
        <div className="space-y-1.5">
          <label
            htmlFor="opp-title"
            className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Title <span className="text-[#FF5400]">*</span>
          </label>
          <input
            ref={titleInputRef}
            id="opp-title"
            name="title"
            type="text"
            required
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.title) || undefined}
            aria-describedby={fieldErrors.title ? 'opp-title-error' : undefined}
            placeholder="e.g. Google CTF 2026 Qualifiers, 4-person team"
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
                  title: 'Enter a clear title for this opportunity.',
                }));
              }
            }}
            className={`${inputClass} font-semibold`}
          />
          {fieldErrors.title ? (
            <p id="opp-title-error" className="text-xs font-medium text-house-red">
              {fieldErrors.title}
            </p>
          ) : null}
        </div>

        {/* Details & Eligibility */}
        <div className="space-y-1.5">
          <label
            htmlFor="opp-description"
            className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Details &amp; Eligibility <span className="text-[#FF5400]">*</span>
          </label>
          <textarea
            ref={descriptionInputRef}
            id="opp-description"
            name="description"
            required
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.description) || undefined}
            aria-describedby={fieldErrors.description ? 'opp-description-error' : undefined}
            placeholder="Share scope, prerequisites, team size, prizes, or coordinator notes…"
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
                  description: 'Add scope, eligibility, or team notes.',
                }));
              }
            }}
            className={`${inputClass} min-h-[140px] resize-y leading-relaxed`}
          />
          {fieldErrors.description ? (
            <p id="opp-description-error" className="text-xs font-medium text-house-red">
              {fieldErrors.description}
            </p>
          ) : null}
        </div>

        {/* External URL + Deadline */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="opp-url"
              className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
            >
              Registration URL <span className="text-[#FF5400]">*</span>
            </label>
            <div className="relative">
              <Link2
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={urlInputRef}
                id="opp-url"
                name="externalUrl"
                type="url"
                required
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.externalUrl) || undefined}
                aria-describedby={fieldErrors.externalUrl ? 'opp-url-error' : undefined}
                placeholder="https://…"
                value={externalUrl}
                onChange={(e) => {
                  setExternalUrl(e.target.value);
                  if (fieldErrors.externalUrl) {
                    setFieldErrors((prev) => ({ ...prev, externalUrl: undefined }));
                  }
                }}
                onBlur={() => {
                  const err = validateUrl(externalUrl);
                  if (err) {
                    setFieldErrors((prev) => ({ ...prev, externalUrl: err }));
                  }
                }}
                className={`${inputClass} pl-9 font-mono text-xs`}
              />
            </div>
            {fieldErrors.externalUrl ? (
              <p id="opp-url-error" className="text-xs font-medium text-house-red">
                {fieldErrors.externalUrl}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="opp-deadline"
              className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
            >
              Registration deadline (optional)
            </label>
            <input
              ref={deadlineInputRef}
              id="opp-deadline"
              name="deadline"
              type="date"
              min={todayYmd}
              value={deadline}
              aria-invalid={Boolean(fieldErrors.deadline) || undefined}
              aria-describedby={fieldErrors.deadline ? 'opp-deadline-error' : undefined}
              onChange={(e) => {
                const next = e.target.value;
                setDeadline(next);
                setFieldErrors((prev) => ({
                  ...prev,
                  deadline: validateDeadline(next),
                }));
              }}
              onBlur={() => {
                setFieldErrors((prev) => ({
                  ...prev,
                  deadline: validateDeadline(deadline),
                }));
              }}
              className={`${inputClass} font-mono text-xs tabular-nums`}
            />
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {deadlinePresets.map((preset) => {
                const isActive = deadline === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setDeadline(preset.value);
                      setFieldErrors((prev) => ({ ...prev, deadline: undefined }));
                    }}
                    className={cn(
                      'inline-flex min-h-8 cursor-pointer items-center rounded-full border px-2.5 font-mono text-[11px] font-semibold transition-colors duration-150',
                      isActive
                        ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                        : 'border-border bg-secondary/45 text-muted-foreground hover-fine:hover:text-foreground',
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
              {deadline ? (
                <button
                  type="button"
                  onClick={() => {
                    setDeadline('');
                    setFieldErrors((prev) => ({ ...prev, deadline: undefined }));
                  }}
                  className="inline-flex min-h-8 cursor-pointer items-center rounded-full border border-border bg-card px-2.5 font-mono text-[11px] font-semibold text-muted-foreground hover-fine:hover:text-foreground"
                >
                  Clear
                </button>
              ) : null}
            </div>
            {fieldErrors.deadline ? (
              <p id="opp-deadline-error" className="text-xs font-medium text-house-red">
                {fieldErrors.deadline}
              </p>
            ) : deadlinePreview ? (
              <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {deadlinePreview}
              </p>
            ) : null}
          </div>
        </div>

        {/* Category Toggle Pills + Target Houses */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label
              id="opp-category-label"
              htmlFor="opp-category"
              className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
            >
              Category
            </label>
            <input id="opp-category" name="type" type="hidden" value={type} />
            <div
              role="radiogroup"
              aria-labelledby="opp-category-label"
              className="flex flex-wrap gap-1.5"
            >
              {OPPORTUNITY_TYPES.map((t) => {
                const isSelected = type === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setType(t.value)}
                    className={cn(
                      'inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40',
                      isSelected
                        ? 'border-transparent bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E]'
                        : 'border-border bg-secondary/45 text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground',
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                id="opp-houses-label"
                className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
              >
                Target Houses ({targetHouses.size}/4)
              </span>
              {targetHouses.size < 4 ? (
                <button
                  type="button"
                  onClick={() => {
                    setTargetHouses(new Set(ALL_HOUSES));
                    setHouseHint('');
                  }}
                  className="inline-flex min-h-8 cursor-pointer items-center rounded-full px-2.5 font-mono text-[11px] font-semibold text-[#C2410C] dark:text-[#FF7A38] hover-fine:hover:bg-[#FF5400]/10"
                >
                  Select all
                </button>
              ) : null}
            </div>
            <div
              role="group"
              aria-labelledby="opp-houses-label"
              className="grid grid-cols-2 gap-2"
            >
              {ALL_HOUSES.map((houseId) => {
                const entry = HOUSE_PALETTE[houseId];
                const isSelected = targetHouses.has(houseId);
                return (
                  <button
                    key={houseId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleHouse(houseId)}
                    style={
                      isSelected
                        ? {
                            backgroundColor: entry.surfaceStrong,
                            borderColor: entry.border,
                            color: entry.color,
                          }
                        : undefined
                    }
                    className={cn(
                      'inline-flex min-h-9 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40',
                      !isSelected &&
                        'border-border bg-secondary/35 text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground',
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span>{entry.name}</span>
                    </span>
                    {isSelected ? <Check size={13} strokeWidth={2.5} aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
            {houseHint ? (
              <p role="status" className="text-xs font-medium text-accent-amber">
                {houseHint}
              </p>
            ) : null}
          </div>
        </div>

        {/* Optional Cover Image */}
        <div className="space-y-2">
          <label
            htmlFor="opp-cover-file"
            className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Cover image (optional)
          </label>
          {image ? (
            <div className="relative max-w-md overflow-hidden rounded-2xl border border-border bg-secondary">
              <img
                src={image}
                alt="Opportunity cover preview"
                className="max-h-56 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setImage(null)}
                aria-label="Remove cover image"
                className="absolute top-2.5 right-2.5 inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white transition-colors duration-150 hover-fine:hover:bg-black"
              >
                <X size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border-2 border-dashed border-border bg-secondary/25 px-5 py-4 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/55 hover-fine:hover:text-foreground"
            >
              <ImageIcon size={17} className="text-[#FF5400]" />
              <span>Upload cover image (JPG / PNG, max 5 MB)</span>
            </button>
          )}
          <input
            id="opp-cover-file"
            name="coverImage"
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleImageUpload}
            className="hidden"
          />
          {fieldErrors.image ? (
            <p role="alert" className="text-xs font-medium text-house-red">
              {fieldErrors.image}
            </p>
          ) : null}
        </div>

        {/* Submit Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-5">
          <button
            type="button"
            onClick={() => navigate('/opportunities')}
            className="h-10 rounded-full border border-border bg-card px-5 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
          >
            Cancel
          </button>
          <Two26ActionPill
            type="submit"
            variant="vermilion"
            size="md"
            loading={createMutation.isPending}
            disabled={createMutation.isPending}
            icon={<Send size={14} />}
          >
            {createMutation.isPending ? 'Posting…' : 'Post opportunity'}
          </Two26ActionPill>
        </div>
      </form>
      </div>
    </div>
  );
}

export default OpportunityCompose;
