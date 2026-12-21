import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CalendarClock, ImageIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { cn } from '../lib/utils';

export type PerkCategory =
  | 'ON_DUTY'
  | 'LEAVE'
  | 'LAB_ACCESS'
  | 'CAREER'
  | 'GENERAL';

const COST_PRESETS = [100, 150, 220, 280, 400, 600] as const;

const CATEGORY_OPTIONS: ReadonlyArray<{
  value: PerkCategory;
  label: string;
  autoSchedule: boolean;
}> = [
  { value: 'ON_DUTY', label: 'On-Duty (OD)', autoSchedule: true },
  { value: 'LEAVE', label: 'Academic Leave', autoSchedule: true },
  { value: 'LAB_ACCESS', label: 'Labs & CTF', autoSchedule: false },
  { value: 'CAREER', label: 'Career', autoSchedule: false },
  { value: 'GENERAL', label: 'General', autoSchedule: false },
];

const IMAGE_PRESETS: ReadonlyArray<{
  url: string;
  label: string;
  gradient: string;
}> = [
  {
    url: '/assets/perks/od-half-day.jpg',
    label: 'OD Half-Day',
    gradient: 'from-[#1C1714] via-[#3A2216] to-[#FF5400]/50',
  },
  {
    url: '/assets/perks/od-full-day.jpg',
    label: 'OD Full-Day',
    gradient: 'from-[#14171D] via-[#1E2E42] to-[#3B82F6]/45',
  },
  {
    url: '/assets/perks/leave-flex.jpg',
    label: 'Flex Leave',
    gradient: 'from-[#131917] via-[#1D352B] to-[#10B981]/40',
  },
  {
    url: '/assets/perks/leave-full-day.jpg',
    label: 'Full-Day Leave',
    gradient: 'from-[#191521] via-[#2D2144] to-[#8B5CF6]/45',
  },
  {
    url: '/assets/perks/ctf-priority-slot.jpg',
    label: 'CTF & Lab',
    gradient: 'from-[#181313] via-[#3A1919] to-[#EF4444]/45',
  },
  {
    url: '/assets/perks/placement-referral.jpg',
    label: 'Career Referral',
    gradient: 'from-[#141414] via-[#2A2622] to-[#F59E0B]/40',
  },
];

export interface EditablePerk {
  id: string;
  name: string;
  description: string;
  cost: number;
  quantityRemaining: number | null;
  claimLimit?: number | null;
  isActive?: boolean;
  category?: PerkCategory;
  imageUrl?: string | null;
  requiresSchedule?: boolean;
}

export interface ManagePerkModalProps {
  isOpen: boolean;
  onClose: () => void;
  perk?: EditablePerk | null;
}

const PERK_ASSET_VERSION = '2';

function withPerkAssetVersion(url: string): string {
  const trimmed = url.trim();
  return /^\/assets\/perks\/[^?]+$/i.test(trimmed)
    ? `${trimmed}?v=${PERK_ASSET_VERSION}`
    : trimmed;
}

function ThumbnailPreset({
  url,
  label,
  gradient,
  selected,
  onSelect,
}: {
  url: string;
  label: string;
  gradient: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'group relative overflow-hidden rounded-lg border text-left transition-[border-color,transform] duration-150 active:scale-[0.97] motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/45',
        selected
          ? 'border-[#FF5400] ring-1 ring-[#FF5400]/40'
          : 'border-border hover-fine:hover:border-foreground/35',
      )}
    >
      <div className={cn('relative aspect-[16/10] w-full bg-gradient-to-br', gradient)}>
        {!failed ? (
          <img
            src={withPerkAssetVersion(url)}
            alt={label}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transform-none"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#F4EFEA]/70">
            <ImageIcon size={16} aria-hidden="true" />
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
        />
        <span className="absolute inset-x-1.5 bottom-1 truncate font-mono text-[9px] font-semibold text-[#F4EFEA]">
          {label}
        </span>
      </div>
    </button>
  );
}

function ManagePerkForm({
  perk,
  onClose,
}: {
  perk?: EditablePerk | null;
  onClose: () => void;
}) {
  const initialCategory: PerkCategory = perk?.category ?? 'GENERAL';
  const [name, setName] = useState(perk?.name ?? '');
  const [description, setDescription] = useState(perk?.description ?? '');
  const [category, setCategory] = useState<PerkCategory>(initialCategory);
  const [requiresSchedule, setRequiresSchedule] = useState<boolean>(
    perk?.requiresSchedule ??
      (initialCategory === 'ON_DUTY' || initialCategory === 'LEAVE'),
  );
  const [cost, setCost] = useState(perk ? perk.cost.toString() : '');
  const [isUnlimited, setIsUnlimited] = useState(
    perk ? perk.quantityRemaining === null : true,
  );
  const [quantity, setQuantity] = useState(
    perk && perk.quantityRemaining !== null
      ? perk.quantityRemaining.toString()
      : '',
  );
  const [noClaimLimit, setNoClaimLimit] = useState(
    perk ? perk.claimLimit == null : true,
  );
  const [claimLimit, setClaimLimit] = useState(
    perk && typeof perk.claimLimit === 'number'
      ? perk.claimLimit.toString()
      : '',
  );
  const [imageUrl, setImageUrl] = useState(perk?.imageUrl ?? '');
  const [isActive, setIsActive] = useState(perk?.isActive ?? true);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    description?: string;
    cost?: string;
    quantity?: string;
    claimLimit?: string;
  }>({});
  const quantityInputRef = useRef<HTMLInputElement | null>(null);
  const claimLimitInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      description: string;
      cost: number;
      quantityRemaining: number | null;
      claimLimit: number | null;
      isActive: boolean;
      category: PerkCategory;
      imageUrl: string | null;
      requiresSchedule: boolean;
    }) => {
      if (perk) {
        return api.put(`/perks/${perk.id}`, payload);
      }
      return api.post('/perks', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['perks'] });
      onClose();
    },
  });

  const handleCategoryChange = (nextCategory: PerkCategory) => {
    setCategory(nextCategory);
    if (nextCategory === 'ON_DUTY' || nextCategory === 'LEAVE') {
      setRequiresSchedule(true);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errors: typeof fieldErrors = {};

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const trimmedImageUrl = imageUrl.trim();
    const parsedCost = Number(cost);

    if (!trimmedName) {
      errors.name = 'Enter a perk title students will recognize.';
    }
    if (!trimmedDescription) {
      errors.description = 'Add brief fulfillment details or approval rules.';
    }
    if (
      cost.trim() === '' ||
      !Number.isFinite(parsedCost) ||
      !Number.isInteger(parsedCost) ||
      parsedCost < 0
    ) {
      errors.cost = 'Enter a whole number of points (0 or more).';
    }

    let parsedQuantity: number | null = null;
    if (!isUnlimited) {
      const q = Number(quantity);
      if (
        quantity.trim() === '' ||
        !Number.isFinite(q) ||
        !Number.isInteger(q) ||
        q < 0
      ) {
        errors.quantity = 'Enter a whole number stock limit, or check Unlimited stock.';
      } else {
        parsedQuantity = q;
      }
    }

    let parsedClaimLimit: number | null = null;
    if (!noClaimLimit) {
      const limit = Number(claimLimit);
      if (
        claimLimit.trim() === '' ||
        !Number.isFinite(limit) ||
        !Number.isInteger(limit) ||
        limit < 1
      ) {
        errors.claimLimit = 'Enter a cap of 1 or more, or check No per-student cap.';
      } else {
        parsedClaimLimit = limit;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    mutation.mutate({
      name: trimmedName,
      description: trimmedDescription,
      cost: parsedCost,
      quantityRemaining: parsedQuantity,
      claimLimit: parsedClaimLimit,
      isActive,
      category,
      imageUrl: trimmedImageUrl || null,
      requiresSchedule,
    });
  };

  const apiError =
    (mutation.error as { response?: { data?: { error?: string } } } | null)?.response?.data?.error ||
    'Could not save perk. Check the fields and try again.';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {mutation.isError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{apiError}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="perk-name">
          Perk title <span className="text-[#FF5400]">*</span>
        </Label>
        <Input
          id="perk-name"
          placeholder="e.g. Half-Day On-Duty (OD) Pass, CTF Priority Slot"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
          }}
          aria-invalid={Boolean(fieldErrors.name) || undefined}
          required
        />
        {fieldErrors.name ? (
          <p className="text-xs font-medium text-destructive">{fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="perk-category">Category</Label>
        <div
          id="perk-category"
          role="radiogroup"
          aria-label="Perk category"
          className="flex flex-wrap gap-1.5"
        >
          {CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleCategoryChange(opt.value)}
                className={cn(
                  'inline-flex min-h-8 cursor-pointer items-center rounded-full border px-3 font-mono text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40',
                  active
                    ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                    : 'border-border bg-secondary/50 text-muted-foreground hover-fine:hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <label
        htmlFor="perk-requires-schedule"
        className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-secondary/25 px-3.5 py-2.5 select-none"
      >
        <div className="flex items-start gap-2.5">
          <CalendarClock
            size={15}
            className="mt-0.5 shrink-0 text-[#FF5400]"
            aria-hidden="true"
          />
          <div>
            <span className="block text-xs font-semibold text-foreground">
              Require date, session &amp; reason
            </span>
            <span className="block text-[11px] text-muted-foreground">
              Auto-enabled for On-Duty and Academic Leave passes.
            </span>
          </div>
        </div>
        <input
          id="perk-requires-schedule"
          type="checkbox"
          checked={requiresSchedule}
          onChange={(e) => setRequiresSchedule(e.target.checked)}
          className="size-4 shrink-0 accent-[#FF5400]"
        />
      </label>

      <div className="space-y-1.5">
        <Label htmlFor="perk-description">
          Fulfillment details <span className="text-[#FF5400]">*</span>
        </Label>
        <Textarea
          id="perk-description"
          placeholder="Explain what students receive and any approval rules..."
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (fieldErrors.description) {
              setFieldErrors((prev) => ({ ...prev, description: undefined }));
            }
          }}
          aria-invalid={Boolean(fieldErrors.description) || undefined}
          rows={3}
          required
        />
        {fieldErrors.description ? (
          <p className="text-xs font-medium text-destructive">{fieldErrors.description}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="perk-cost">
          Cost (points) <span className="text-[#FF5400]">*</span>
        </Label>
        <Input
          id="perk-cost"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          placeholder="150"
          value={cost}
          onChange={(e) => {
            setCost(e.target.value);
            if (fieldErrors.cost) setFieldErrors((prev) => ({ ...prev, cost: undefined }));
          }}
          aria-invalid={Boolean(fieldErrors.cost) || undefined}
          className="font-mono tabular-nums"
          required
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {COST_PRESETS.map((preset) => {
            const active = cost === String(preset);
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setCost(String(preset));
                  if (fieldErrors.cost) setFieldErrors((prev) => ({ ...prev, cost: undefined }));
                }}
                className={cn(
                  'inline-flex min-h-8 cursor-pointer items-center rounded-full border px-2.5 font-mono text-[11px] font-semibold tabular-nums transition-colors duration-150 motion-reduce:transition-none',
                  active
                    ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                    : 'border-border bg-secondary/50 text-muted-foreground hover-fine:hover:text-foreground',
                )}
              >
                {preset.toLocaleString()} pts
              </button>
            );
          })}
        </div>
        {fieldErrors.cost ? (
          <p className="text-xs font-medium text-destructive">{fieldErrors.cost}</p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="perk-quantity" className="text-xs">
              Stock limit
            </Label>
            <label
              htmlFor="perk-unlimited"
              className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 text-[11px] font-medium text-foreground select-none"
            >
              <input
                id="perk-unlimited"
                type="checkbox"
                checked={isUnlimited}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIsUnlimited(next);
                  if (next) {
                    setFieldErrors((prev) => ({ ...prev, quantity: undefined }));
                  } else {
                    requestAnimationFrame(() => quantityInputRef.current?.focus());
                  }
                }}
                className="size-3.5 accent-[#FF5400]"
              />
              <span>Unlimited</span>
            </label>
          </div>
          <Input
            ref={quantityInputRef}
            id="perk-quantity"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            disabled={isUnlimited}
            placeholder={isUnlimited ? 'Open stock' : 'e.g. 25'}
            value={isUnlimited ? '' : quantity}
            onChange={(e) => {
              setQuantity(e.target.value);
              if (fieldErrors.quantity) {
                setFieldErrors((prev) => ({ ...prev, quantity: undefined }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.quantity) || undefined}
            className="font-mono tabular-nums disabled:opacity-50"
          />
          {fieldErrors.quantity ? (
            <p className="text-[11px] font-medium text-destructive">{fieldErrors.quantity}</p>
          ) : null}
        </div>

        <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="perk-claim-limit" className="text-xs">
              Term cap
            </Label>
            <label
              htmlFor="perk-no-claim-limit"
              className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 text-[11px] font-medium text-foreground select-none"
            >
              <input
                id="perk-no-claim-limit"
                type="checkbox"
                checked={noClaimLimit}
                onChange={(e) => {
                  const next = e.target.checked;
                  setNoClaimLimit(next);
                  if (next) {
                    setFieldErrors((prev) => ({ ...prev, claimLimit: undefined }));
                  } else {
                    requestAnimationFrame(() => claimLimitInputRef.current?.focus());
                  }
                }}
                className="size-3.5 accent-[#FF5400]"
              />
              <span>No cap</span>
            </label>
          </div>
          <Input
            ref={claimLimitInputRef}
            id="perk-claim-limit"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            disabled={noClaimLimit}
            placeholder={noClaimLimit ? 'No per-student cap' : 'e.g. 2'}
            value={noClaimLimit ? '' : claimLimit}
            onChange={(e) => {
              setClaimLimit(e.target.value);
              if (fieldErrors.claimLimit) {
                setFieldErrors((prev) => ({ ...prev, claimLimit: undefined }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.claimLimit) || undefined}
            className="font-mono tabular-nums disabled:opacity-50"
          />
          {fieldErrors.claimLimit ? (
            <p className="text-[11px] font-medium text-destructive">{fieldErrors.claimLimit}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="perk-image-url">Cover image URL</Label>
        <Input
          id="perk-image-url"
          placeholder="/assets/perks/od-half-day.jpg"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          className="font-mono text-xs"
        />
        <div className="grid grid-cols-3 gap-2">
          {IMAGE_PRESETS.map((preset) => (
            <ThumbnailPreset
              key={preset.url}
              url={preset.url}
              label={preset.label}
              gradient={preset.gradient}
              selected={imageUrl.trim() === preset.url}
              onSelect={() => setImageUrl(preset.url)}
            />
          ))}
        </div>
      </div>

      <label
        htmlFor="perk-active"
        className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-secondary/25 px-3.5 py-2.5 select-none"
      >
        <div>
          <span className="block text-xs font-semibold text-foreground">
            Active in student catalogue
          </span>
          <span className="block text-[11px] text-muted-foreground">
            Turn off to pause this perk without deleting it.
          </span>
        </div>
        <input
          id="perk-active"
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="size-4 shrink-0 accent-[#FF5400]"
        />
      </label>

      <DialogFooter className="mt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={mutation.isPending}
          className="bg-[#FF5400] text-white hover-fine:hover:bg-[#E04800]"
        >
          {mutation.isPending ? 'Saving...' : 'Save perk'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ManagePerkModal({ isOpen, onClose, perk }: ManagePerkModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card text-card-foreground border-border">
        <DialogHeader>
          <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
            {perk ? 'Edit Perk' : 'Add Perk'}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Configure category, scheduling requirements, point cost, term cap, and artwork.
          </DialogDescription>
        </DialogHeader>
        {isOpen ? (
          <ManagePerkForm
            key={perk?.id ?? 'new'}
            perk={perk}
            onClose={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
