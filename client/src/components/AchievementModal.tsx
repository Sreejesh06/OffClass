import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CVE_ID_REGEX,
  EVENT_LEVELS,
  EVENT_LEVEL_LABELS,
  STANDING_PRESETS_BY_CATEGORY,
  STUDENT_SUBMISSION_CATEGORIES,
  resolveAchievementScoring,
  type EventLevel,
  type LiveRubricEntry,
  type StudentSubmissionCategory,
} from 'shared';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { TrophyIcon } from '@/components/icons/huge';
import { cn } from '@/lib/cn';
import { api } from '../lib/api';

export interface AchievementModalProps {
  onClose: () => void;
  onSuccess: () => void;
  initialTitle?: string;
  initialCategory?: string;
  opportunityId?: string;
}

interface PublicRubricRow {
  id: string;
  activityKey: string;
  points: number;
  isActive: boolean;
}

const VALID_STUDENT_CATEGORY_SET = new Set<string>(
  STUDENT_SUBMISSION_CATEGORIES.map((c) => c.value),
);

function normalizeInitialCategory(raw?: string): StudentSubmissionCategory {
  const upper = (raw ?? '').toUpperCase();
  if (VALID_STUDENT_CATEGORY_SET.has(upper)) {
    return upper as StudentSubmissionCategory;
  }
  return 'BUG_BOUNTY';
}

function toLocalISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTierBadgeClasses(tier: 1 | 2 | 3 | 4): string {
  switch (tier) {
    case 1:
      return 'border-[#FF5400]/35 bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]';
    case 2:
      return 'border-house-blue/35 bg-house-blue/10 text-house-blue';
    case 3:
      return 'border-house-green/35 bg-house-green/10 text-house-green';
    case 4:
      return 'border-border bg-secondary text-muted-foreground';
  }
}

interface FieldErrors {
  title?: string;
  date?: string;
  position?: string;
  cveId?: string;
  proofUrl?: string;
  proof?: string;
}

const ALL_PRESET_VALUES = new Set<string>(
  Object.values(STANDING_PRESETS_BY_CATEGORY).flat(),
);

export function AchievementModal({
  onClose,
  onSuccess,
  initialTitle,
  initialCategory,
  opportunityId,
}: AchievementModalProps) {
  const queryClient = useQueryClient();

  const todayISO = useMemo(() => toLocalISODate(new Date()), []);
  const yesterdayISO = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalISODate(d);
  }, []);

  const semesterPresets = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const isOdd = now.getMonth() + 1 >= 7;
    if (isOdd) {
      return [
        `Odd Sem ${year}`,
        `Even Sem ${year}`,
        `Odd Sem ${year - 1}`,
      ];
    }
    return [
      `Even Sem ${year}`,
      `Odd Sem ${year - 1}`,
      `Even Sem ${year - 1}`,
    ];
  }, []);

  const { data: publicRubricRows = [] } = useQuery<PublicRubricRow[]>({
    queryKey: ['public-rubric'],
    staleTime: 60_000,
    queryFn: async () => {
      const res = await api.get('/users/rubric');
      return Array.isArray(res.data?.rubric) ? res.data.rubric : [];
    },
  });

  const liveRubricMap = useMemo(() => {
    const map = new Map<string, LiveRubricEntry>();
    for (const row of publicRubricRows) {
      map.set(row.activityKey, {
        id: row.id,
        points: row.points,
        isActive: row.isActive,
      });
    }
    return map;
  }, [publicRubricRows]);

  const makeInitialForm = (keepInitialContext: boolean) => {
    const defaultCategory = normalizeInitialCategory(
      keepInitialContext ? initialCategory : undefined,
    );
    return {
      title: keepInitialContext ? initialTitle || '' : '',
      category: defaultCategory,
      eventLevel: 'COLLEGE' as EventLevel,
      position: STANDING_PRESETS_BY_CATEGORY[defaultCategory][0] ?? '',
      date: '',
      semester: '',
      prize: '',
      cveId: '',
      proofUrl: '',
      description: '',
      images: [] as string[],
    };
  };

  const [formData, setFormData] = useState(() => makeInitialForm(true));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState<{
    title: string;
    points: number;
    tierLabel: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedCategoryMeta = useMemo(
    () =>
      STUDENT_SUBMISSION_CATEGORIES.find(
        (c) => c.value === formData.category,
      ) ?? STUDENT_SUBMISSION_CATEGORIES[0]!,
    [formData.category],
  );

  const standingPresets = STANDING_PRESETS_BY_CATEGORY[formData.category];

  const isCveSubmission =
    formData.category === 'BUG_BOUNTY' &&
    /\bcve\b/i.test(formData.position.trim());

  const estimatedScoring = useMemo(
    () =>
      resolveAchievementScoring(
        {
          category: formData.category,
          eventLevel: selectedCategoryMeta.requiresLevel
            ? formData.eventLevel
            : null,
          position: formData.position,
          title: formData.title,
          cveId: formData.cveId,
        },
        liveRubricMap,
      ),
    [
      formData.category,
      formData.eventLevel,
      formData.position,
      formData.title,
      formData.cveId,
      selectedCategoryMeta.requiresLevel,
      liveRubricMap,
    ],
  );

  const validateAll = (): FieldErrors => {
    const errs: FieldErrors = {};
    const titleTrimmed = formData.title.trim();
    if (titleTrimmed.length < 2) {
      errs.title = 'Enter an event or achievement title (at least 2 characters).';
    }

    const dateTrimmed = formData.date.trim();
    if (!dateTrimmed) {
      errs.date = 'Select the date of the event or result.';
    } else if (dateTrimmed > todayISO) {
      errs.date = 'Event date cannot be in the future.';
    }

    if (!formData.position.trim()) {
      errs.position = 'Enter your outcome or select a preset below.';
    }

    const cveTrimmed = formData.cveId.trim().toUpperCase();
    if (isCveSubmission && !cveTrimmed) {
      errs.cveId = 'Published CVE submissions require a CVE ID (for example, CVE-2026-1234).';
    } else if (cveTrimmed && !CVE_ID_REGEX.test(cveTrimmed)) {
      errs.cveId = 'Use format CVE-YYYY-NNNN (for example, CVE-2026-1234).';
    }

    const urlTrimmed = formData.proofUrl.trim();
    if (urlTrimmed && !/^https?:\/\//i.test(urlTrimmed)) {
      errs.proofUrl = 'Proof URL must start with http:// or https://';
    } else if (formData.category === 'STARTUP_PRODUCT' && !urlTrimmed) {
      errs.proofUrl =
        'Startup products require a live product, repository, or incubation proof URL.';
    }

    if (!urlTrimmed && formData.images.length === 0) {
      errs.proof =
        'Attach a proof URL or at least one evidence screenshot before submitting.';
    }

    return errs;
  };

  const handleCategoryChange = (nextCategory: StudentSubmissionCategory) => {
    const presets = STANDING_PRESETS_BY_CATEGORY[nextCategory];
    setFormData((prev) => {
      const keepCustomPosition =
        prev.position.trim().length > 0 && !ALL_PRESET_VALUES.has(prev.position);
      return {
        ...prev,
        category: nextCategory,
        position: keepCustomPosition ? prev.position : (presets[0] ?? ''),
        cveId: nextCategory === 'BUG_BOUNTY' ? prev.cveId : '',
      };
    });
    setFieldErrors((prev) => ({
      ...prev,
      position: undefined,
      cveId: undefined,
      proofUrl: undefined,
      proof: undefined,
    }));
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const resetInput = () => {
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    if (formData.images.length >= 5) {
      setError('You can attach up to 5 evidence images.');
      resetInput();
      return;
    }

    const file = files[0]!;
    if (!file.type.startsWith('image/')) {
      setError('Unsupported file type. Select a JPG, PNG, or WebP image.');
      resetInput();
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image is over 10 MB. Choose a smaller photo.');
      resetInput();
      return;
    }

    setIsProcessingImage(true);
    setError(null);

    const reader = new FileReader();
    reader.onerror = () => {
      setError('Could not read the selected image. Try a JPG or PNG file.');
      setIsProcessingImage(false);
      resetInput();
    };
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => {
        setError(
          'Could not decode that image (HEIC or corrupt files are unsupported). Convert to JPG or PNG and try again.',
        );
        setIsProcessingImage(false);
        resetInput();
      };
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const MAX_DIMENSION = 800;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_DIMENSION) {
              height *= MAX_DIMENSION / width;
              width = MAX_DIMENSION;
            }
          } else if (height > MAX_DIMENSION) {
            width *= MAX_DIMENSION / height;
            height = MAX_DIMENSION;
          }

          canvas.width = Math.max(1, Math.round(width));
          canvas.height = Math.max(1, Math.round(height));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setError('Could not process image in this browser. Try again.');
          } else {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const base64Str = canvas.toDataURL('image/jpeg', 0.8);
            setFormData((prev) => ({
              ...prev,
              images: [...prev.images, base64Str],
            }));
            setFieldErrors((prev) => ({ ...prev, proof: undefined }));
          }
        } catch {
          setError('Could not resize the selected image. Try a different photo.');
        } finally {
          setIsProcessingImage(false);
          resetInput();
        }
      };
      img.src = (event.target?.result as string) || '';
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextErrors = validateAll();
    setFieldErrors(nextErrors);

    const firstInvalidId = nextErrors.title
      ? 'ach-title'
      : nextErrors.date
        ? 'ach-date'
        : nextErrors.position
          ? 'ach-position'
          : nextErrors.cveId
            ? 'ach-cve-id'
            : nextErrors.proofUrl
              ? 'ach-proof-url'
              : nextErrors.proof
                ? 'ach-proof-url'
                : null;

    if (firstInvalidId) {
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    setLoading(true);

    try {
      const res = await api.post('/users/me/achievements', {
        title: formData.title.trim(),
        category: formData.category,
        eventLevel: selectedCategoryMeta.requiresLevel
          ? formData.eventLevel
          : null,
        position: formData.position.trim(),
        date: formData.date,
        semester: formData.semester.trim() || null,
        prize: formData.prize.trim() || null,
        cveId: formData.cveId.trim() ? formData.cveId.trim().toUpperCase() : null,
        proofUrl: formData.proofUrl.trim() || null,
        description: formData.description.trim() || null,
        images: formData.images,
        opportunityId: submittedSummary ? undefined : opportunityId,
      });
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      const savedPoints =
        typeof res.data?.scoring?.points === 'number'
          ? res.data.scoring.points
          : estimatedScoring.points;
      const savedTierLabel =
        typeof res.data?.scoring?.tierLabel === 'string'
          ? res.data.scoring.tierLabel
          : estimatedScoring.tierLabel;
      setSubmittedSummary({
        title: formData.title.trim(),
        points: savedPoints,
        tierLabel: savedTierLabel,
      });
    } catch (err: unknown) {
      const msg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { error?: string } } }).response
          ?.data?.error === 'string'
          ? (err as { response: { data: { error: string } } }).response.data
              .error
          : 'Could not submit achievement. Check required fields and try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (
      name === 'title' ||
      name === 'date' ||
      name === 'position' ||
      name === 'cveId' ||
      name === 'proofUrl'
    ) {
      setFieldErrors((prev) => ({
        ...prev,
        [name]: undefined,
        ...(name === 'proofUrl' ? { proof: undefined } : {}),
      }));
    }
  };

  const handleSubmitAnother = () => {
    setFormData(makeInitialForm(false));
    setFieldErrors({});
    setError(null);
    setSubmittedSummary(null);
  };

  const handleDismiss = () => {
    if (submittedSummary) {
      onSuccess();
    } else {
      onClose();
    }
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20';

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) handleDismiss();
      }}
    >
      <DialogContent className="sm:max-w-xl max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        {submittedSummary ? (
          <div className="p-8 text-center space-y-5">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-house-green/30 bg-house-green/12 text-house-green">
              <CheckCircle2 size={28} />
            </div>
            <div className="space-y-1.5">
              <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                Submitted for faculty review
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                <strong className="font-semibold text-foreground">
                  {submittedSummary.title}
                </strong>{' '}
                is now visible under Achievements on your profile as Pending review.
              </DialogDescription>
            </div>
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#FF5400]/30 bg-[#FF5400]/10 px-4 py-1.5 font-mono text-xs font-semibold text-[#C2410C] dark:text-[#FF7A38] tabular-nums">
              <Sparkles size={13} />
              <span>{submittedSummary.tierLabel}</span>
              <span aria-hidden>·</span>
              <span>+{submittedSummary.points} pts on approval</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleSubmitAnother}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary cursor-pointer"
              >
                <Plus size={14} />
                <span>Submit another</span>
              </button>
              <button
                type="button"
                onClick={onSuccess}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FF5400] px-5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 hover-fine:hover:opacity-92 active:scale-[0.97] cursor-pointer"
              >
                <Check size={14} strokeWidth={2.4} />
                <span>Done</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
                  <TrophyIcon size={18} />
                </div>
                <div>
                  <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                    Submit Achievement
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    Proof-backed submissions scored across 4 priority tiers.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-6 overflow-y-auto flex flex-col gap-4"
            >
              {opportunityId ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-[#FF5400]/30 bg-[#FF5400]/[0.07] px-3.5 py-2.5 text-xs font-medium text-foreground">
                  <TrophyIcon size={15} className="text-[#FF5400] shrink-0" />
                  <span>Linked to this opportunity for completion credit.</span>
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              {/* Tiered Category Selector */}
              <div className="space-y-2">
                <span
                  id="ach-category-label"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  Category &amp; Priority Tier *
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="ach-category-label"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                >
                  {STUDENT_SUBMISSION_CATEGORIES.map((opt) => {
                    const isSelected = formData.category === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleCategoryChange(opt.value)}
                        className={cn(
                          'flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer',
                          isSelected
                            ? 'border-[#FF5400] bg-[#FF5400]/[0.08] ring-1 ring-[#FF5400]/30'
                            : 'border-border bg-secondary/30 hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary/60',
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {opt.label}
                          </span>
                          <span
                            className={cn(
                              'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap',
                              getTierBadgeClasses(opt.tier),
                            )}
                          >
                            {opt.tierBadge}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {selectedCategoryMeta.summary}
                </p>
              </div>

              {/* Competition Level Selector (CTF & Hackathon only) */}
              {selectedCategoryMeta.requiresLevel ? (
                <div className="space-y-1.5">
                  <span
                    id="ach-level-label"
                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                  >
                    Competition Level *
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="ach-level-label"
                    className="flex flex-wrap gap-1.5"
                  >
                    {EVENT_LEVELS.map((lvl) => {
                      const active = formData.eventLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            setFormData((prev) => ({ ...prev, eventLevel: lvl }))
                          }
                          className={cn(
                            'inline-flex min-h-[34px] items-center rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                            active
                              ? 'border-house-blue bg-house-blue text-white'
                              : 'border-border bg-secondary/50 text-foreground hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary',
                          )}
                        >
                          {EVENT_LEVEL_LABELS[lvl]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Live Estimated Points Preview */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FF5400]/30 bg-[#FF5400]/[0.06] px-4 py-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold',
                        getTierBadgeClasses(estimatedScoring.tier),
                      )}
                    >
                      {estimatedScoring.tierLabel}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {estimatedScoring.activityKey}
                    </span>
                  </div>
                  <p className="text-xs text-foreground/85 leading-snug">
                    {estimatedScoring.description}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-xl font-extrabold text-[#C2410C] dark:text-[#FF7A38] tabular-nums">
                    +{estimatedScoring.points}
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    est. pts
                  </div>
                </div>
              </div>

              {/* Title */}
              <div>
                <label
                  htmlFor="ach-title"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                >
                  Event / Achievement Title *
                </label>
                <input
                  id="ach-title"
                  required
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.title) || undefined}
                  maxLength={200}
                  placeholder={
                    formData.category === 'BUG_BOUNTY'
                      ? 'e.g. Auth bypass in vendor SSO portal'
                      : formData.category === 'STARTUP_PRODUCT'
                        ? 'e.g. CampusGuard SaaS Security Scanner'
                        : 'e.g. Smart India Hackathon / DEFCON Quals'
                  }
                  className={cn(
                    inputClass,
                    fieldErrors.title &&
                      'border-house-red focus:border-house-red',
                  )}
                />
                {fieldErrors.title ? (
                  <p className="mt-1 text-xs font-medium text-house-red">
                    {fieldErrors.title}
                  </p>
                ) : null}
              </div>

              {/* Standing / Outcome + Contextual Presets */}
              <div className="space-y-2">
                <label
                  htmlFor="ach-position"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  Standing / Outcome *
                </label>
                <input
                  id="ach-position"
                  required
                  name="position"
                  value={formData.position}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.position) || undefined}
                  maxLength={100}
                  placeholder="Select a preset or type your verified outcome"
                  className={cn(
                    inputClass,
                    fieldErrors.position &&
                      'border-house-red focus:border-house-red',
                  )}
                />
                <div className="flex flex-wrap gap-1.5">
                  {standingPresets.map((preset) => {
                    const active = formData.position === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            position: preset,
                          }));
                          setFieldErrors((prev) => ({
                            ...prev,
                            position: undefined,
                            cveId: undefined,
                          }));
                        }}
                        className={cn(
                          'inline-flex min-h-[28px] items-center rounded-full border px-2.5 text-[11px] font-semibold transition-colors duration-150 cursor-pointer',
                          active
                            ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                            : 'border-border bg-secondary/40 text-muted-foreground hover-fine:hover:border-foreground/30 hover-fine:hover:text-foreground',
                        )}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.position ? (
                  <p className="text-xs font-medium text-house-red">
                    {fieldErrors.position}
                  </p>
                ) : null}
              </div>

              {/* CVE ID (Bug Bounty category) */}
              {formData.category === 'BUG_BOUNTY' ? (
                <div>
                  <label
                    htmlFor="ach-cve-id"
                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                  >
                    CVE ID {isCveSubmission ? '*' : '(Optional for non-CVE bounty)'}
                  </label>
                  <input
                    id="ach-cve-id"
                    name="cveId"
                    value={formData.cveId}
                    onChange={handleChange}
                    aria-invalid={Boolean(fieldErrors.cveId) || undefined}
                    maxLength={40}
                    placeholder="CVE-2026-12345"
                    className={cn(
                      inputClass,
                      'font-mono uppercase',
                      fieldErrors.cveId &&
                        'border-house-red focus:border-house-red',
                    )}
                  />
                  {fieldErrors.cveId ? (
                    <p className="mt-1 text-xs font-medium text-house-red">
                      {fieldErrors.cveId}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Date + Quick Chips */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="ach-date"
                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                  >
                    Date *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, date: todayISO }));
                        setFieldErrors((prev) => ({ ...prev, date: undefined }));
                      }}
                      className="inline-flex min-h-[28px] items-center rounded-full border border-border bg-secondary/50 px-2.5 text-[11px] font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400] cursor-pointer"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, date: yesterdayISO }));
                        setFieldErrors((prev) => ({ ...prev, date: undefined }));
                      }}
                      className="inline-flex min-h-[28px] items-center rounded-full border border-border bg-secondary/50 px-2.5 text-[11px] font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400] cursor-pointer"
                    >
                      Yesterday
                    </button>
                  </div>
                </div>
                <input
                  id="ach-date"
                  required
                  type="date"
                  name="date"
                  max={todayISO}
                  value={formData.date}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.date) || undefined}
                  className={cn(
                    inputClass,
                    'font-mono tabular-nums [color-scheme:light] dark:[color-scheme:dark]',
                    fieldErrors.date &&
                      'border-house-red focus:border-house-red',
                  )}
                />
                {fieldErrors.date ? (
                  <p className="mt-1 text-xs font-medium text-house-red">
                    {fieldErrors.date}
                  </p>
                ) : null}
              </div>

              {/* Mandatory Verification Proof Section */}
              <div className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-foreground">
                      Verification Proof *
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                      <ExternalLink size={10} />
                      <span>URL or screenshot required</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {selectedCategoryMeta.proofHint}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="ach-proof-url"
                    className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1"
                  >
                    Proof URL {selectedCategoryMeta.requiresProofUrl ? '*' : ''}
                  </label>
                  <input
                    id="ach-proof-url"
                    name="proofUrl"
                    type="url"
                    value={formData.proofUrl}
                    onChange={handleChange}
                    aria-invalid={
                      Boolean(fieldErrors.proofUrl || fieldErrors.proof) || undefined
                    }
                    maxLength={500}
                    placeholder={selectedCategoryMeta.proofPlaceholder}
                    className={cn(
                      inputClass,
                      (fieldErrors.proofUrl || fieldErrors.proof) &&
                        'border-house-red focus:border-house-red',
                    )}
                  />
                  {fieldErrors.proofUrl ? (
                    <p className="mt-1 text-xs font-medium text-house-red">
                      {fieldErrors.proofUrl}
                    </p>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="ach-images"
                      className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"
                    >
                      Evidence Screenshots
                    </label>
                    <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                      {formData.images.length} / 5 attached
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {formData.images.map((img, i) => (
                      <div
                        key={i}
                        className="relative size-20 overflow-hidden rounded-xl border border-border bg-secondary"
                      >
                        <img
                          src={img}
                          alt={`Evidence ${i + 1}`}
                          className="size-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(i)}
                          aria-label={`Remove evidence image ${i + 1}`}
                          className="absolute top-1 right-1 inline-flex size-7 items-center justify-center rounded-full bg-black/75 text-white shadow-sm transition-colors duration-150 hover-fine:hover:bg-house-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}

                    {formData.images.length < 5 ? (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isProcessingImage}
                        className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-card text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400] hover-fine:hover:text-[#FF5400] cursor-pointer"
                      >
                        {isProcessingImage ? (
                          <span className="font-mono text-[10px]">Resizing…</span>
                        ) : (
                          <>
                            <Upload size={16} />
                            <span className="text-[11px] font-semibold">Add</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>
                  <input
                    id="ach-images"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Upload evidence image"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                  />
                </div>

                {fieldErrors.proof ? (
                  <p className="text-xs font-medium text-house-red">
                    {fieldErrors.proof}
                  </p>
                ) : null}
              </div>

              {/* Prize & Semester */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="ach-prize"
                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                  >
                    Prize / Bounty / Traction (Optional)
                  </label>
                  <input
                    id="ach-prize"
                    name="prize"
                    value={formData.prize}
                    onChange={handleChange}
                    maxLength={200}
                    placeholder="e.g. $500 bounty, 400 active users"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ach-semester"
                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                  >
                    Semester (Optional)
                  </label>
                  <input
                    id="ach-semester"
                    name="semester"
                    value={formData.semester}
                    onChange={handleChange}
                    maxLength={50}
                    placeholder="e.g. Odd Sem 2026"
                    className={inputClass}
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {semesterPresets.map((sem) => {
                      const active = formData.semester === sem;
                      return (
                        <button
                          key={sem}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({ ...prev, semester: sem }))
                          }
                          className={cn(
                            'inline-flex min-h-[26px] items-center rounded-full border px-2 text-[10px] font-semibold transition-colors duration-150 cursor-pointer',
                            active
                              ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                              : 'border-border bg-secondary/40 text-muted-foreground hover-fine:hover:text-foreground',
                          )}
                        >
                          {sem}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Description / Notes */}
              <div>
                <label
                  htmlFor="ach-description"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                >
                  Additional Notes (Optional)
                </label>
                <textarea
                  id="ach-description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  maxLength={2000}
                  placeholder="Context for faculty reviewers, team members, or write-up details…"
                  rows={2}
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div className="pt-3 border-t border-border">
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={loading}
                    className="h-10 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading || isProcessingImage}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#FF5400] px-5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:opacity-60 cursor-pointer"
                  >
                    <Check size={15} strokeWidth={2.4} />
                    <span>
                      {loading
                        ? 'Submitting…'
                        : `Submit (+${estimatedScoring.points} est. pts)`}
                    </span>
                  </button>
                </div>
                <p className="mt-2.5 text-right text-[11px] text-muted-foreground">
                  Approved achievements add term points and are verified on Polygon Amoy.
                </p>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
