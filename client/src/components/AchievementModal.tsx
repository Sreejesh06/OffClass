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
  Plus,
  Upload,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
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
  opportunityId?: string;
}

type AchievementCategory =
  | 'HACKATHON'
  | 'CTF'
  | 'COMPETITION'
  | 'PUBLICATION'
  | 'OTHER';

const CATEGORY_OPTIONS: readonly {
  value: AchievementCategory;
  label: string;
}[] = [
  { value: 'HACKATHON', label: 'Hackathon' },
  { value: 'CTF', label: 'CTF' },
  { value: 'COMPETITION', label: 'Competition' },
  { value: 'PUBLICATION', label: 'Publication' },
  { value: 'OTHER', label: 'Other' },
];

const STANDING_PRESETS = [
  '1st Place',
  '2nd Place',
  '3rd Place',
  'Top 10',
  'Finalist',
  'Participant',
] as const;

function toLocalISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface FieldErrors {
  title?: string;
  date?: string;
  position?: string;
}

export function AchievementModal({
  onClose,
  onSuccess,
  initialTitle,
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

  const makeInitialForm = (keepInitialTitle: boolean) => ({
    title: keepInitialTitle ? initialTitle || '' : '',
    category: 'HACKATHON' as AchievementCategory,
    position: '',
    date: '',
    semester: '',
    prize: '',
    description: '',
    images: [] as string[],
  });

  const [formData, setFormData] = useState(() => makeInitialForm(true));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateField = (
    field: keyof FieldErrors,
    val: string,
  ): string | undefined => {
    const trimmed = val.trim();
    if (field === 'title') {
      if (trimmed.length < 2) {
        return 'Enter an event or achievement title (at least 2 characters).';
      }
    } else if (field === 'date') {
      if (!trimmed) {
        return 'Select the date of the event or result.';
      }
      if (trimmed > todayISO) {
        return 'Event date cannot be in the future.';
      }
    } else if (field === 'position') {
      if (!trimmed) {
        return 'Enter your standing or select a preset below.';
      }
    }
    return undefined;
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

    const nextErrors: FieldErrors = {
      title: validateField('title', formData.title),
      date: validateField('date', formData.date),
      position: validateField('position', formData.position),
    };
    setFieldErrors(nextErrors);

    const firstInvalidId = nextErrors.title
      ? 'ach-title'
      : nextErrors.date
        ? 'ach-date'
        : nextErrors.position
          ? 'ach-position'
          : null;

    if (firstInvalidId) {
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    setLoading(true);

    try {
      await api.post('/users/me/achievements', {
        title: formData.title.trim(),
        category: formData.category,
        position: formData.position.trim(),
        date: formData.date,
        semester: formData.semester.trim() || null,
        prize: formData.prize.trim() || null,
        description: formData.description.trim() || null,
        images: formData.images,
        opportunityId: submittedTitle ? undefined : opportunityId,
      });
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      setSubmittedTitle(formData.title.trim());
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
    if (name === 'title' || name === 'date' || name === 'position') {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSubmitAnother = () => {
    setFormData(makeInitialForm(false));
    setFieldErrors({});
    setError(null);
    setSubmittedTitle(null);
  };

  const handleDismiss = () => {
    if (submittedTitle) {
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
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        {submittedTitle ? (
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
                  {submittedTitle}
                </strong>{' '}
                is now visible under Achievements on your profile as Pending review. Points will be added once faculty approves it.
              </DialogDescription>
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
                    Submit CTF results, hackathons, or publications for faculty review and verification.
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
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      title: validateField('title', formData.title),
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.title) || undefined}
                  maxLength={200}
                  placeholder="e.g. DEFCON 34 Qualifiers / Smart India Hackathon"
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

              {/* Category Toggle Chips */}
              <div>
                <span
                  id="ach-category-label"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                >
                  Category *
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="ach-category-label"
                  className="flex flex-wrap gap-1.5"
                >
                  {CATEGORY_OPTIONS.map((opt) => {
                    const isSelected = formData.category === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            category: opt.value,
                          }))
                        }
                        className={cn(
                          'inline-flex min-h-[34px] items-center rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                          isSelected
                            ? 'border-[#FF5400] bg-[#FF5400] text-white'
                            : 'border-border bg-secondary/50 text-foreground hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary',
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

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
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      date: validateField('date', formData.date),
                    }))
                  }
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

              {/* Standing / Result + Quick Presets */}
              <div className="space-y-2">
                <label
                  htmlFor="ach-position"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  Standing / Result *
                </label>
                <input
                  id="ach-position"
                  required
                  name="position"
                  value={formData.position}
                  onChange={handleChange}
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      position: validateField('position', formData.position),
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.position) || undefined}
                  maxLength={100}
                  placeholder="e.g. 1st Place, Top 25"
                  className={cn(
                    inputClass,
                    fieldErrors.position &&
                      'border-house-red focus:border-house-red',
                  )}
                />
                <div className="flex flex-wrap gap-1.5">
                  {STANDING_PRESETS.map((preset) => {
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

              {/* Prize & Semester */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="ach-prize"
                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                  >
                    Prize / Bounty (Optional)
                  </label>
                  <input
                    id="ach-prize"
                    name="prize"
                    value={formData.prize}
                    onChange={handleChange}
                    maxLength={200}
                    placeholder="e.g. ₹25,000, CVE Credit"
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

              {/* Description */}
              <div>
                <label
                  htmlFor="ach-description"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5"
                >
                  Verification Links &amp; Notes (Optional)
                </label>
                <textarea
                  id="ach-description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  maxLength={2000}
                  placeholder="CTFtime scoreboard URL, repository, DOI, or write-up link…"
                  rows={3}
                  className={`${inputClass} resize-none`}
                />
              </div>

              {/* Evidence Photos */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="ach-images"
                    className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                  >
                    Evidence Photos (Optional)
                  </label>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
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
                      className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-secondary/25 text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400] hover-fine:hover:text-[#FF5400] cursor-pointer"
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
                    <span>{loading ? 'Submitting…' : 'Submit achievement'}</span>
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
