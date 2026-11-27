import { useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  Image as ImageIcon,
  Link2,
  Send,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Compass01Icon } from '@/components/icons/huge';
import { api } from '../lib/api';
import type { House, OpportunityType } from 'shared';
import { cn } from '../lib/utils';

const OPPORTUNITY_TYPES: { value: OpportunityType; label: string }[] = [
  { value: 'BUG_BOUNTY', label: 'Bug Bounty' },
  { value: 'HACKATHON', label: 'Hackathon' },
  { value: 'CTF', label: 'Capture The Flag (CTF)' },
  { value: 'INTERNSHIP', label: 'Internship / Placement' },
  { value: 'WORKSHOP', label: 'Workshop / Training' },
  { value: 'CERT_DISCOUNT', label: 'Certification Voucher / Discount' },
  { value: 'OTHER', label: 'Other Dispatch' },
];

const HOUSE_OPTIONS: {
  id: House;
  label: string;
  dot: string;
  activeClass: string;
}[] = [
  {
    id: 'RED',
    label: 'Red House',
    dot: 'var(--house-red)',
    activeClass:
      'border-rose-500/45 bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'BLUE',
    label: 'Blue House',
    dot: 'var(--house-blue)',
    activeClass:
      'border-blue-500/45 bg-blue-500/12 text-blue-700 dark:text-blue-300',
  },
  {
    id: 'GREEN',
    label: 'Green House',
    dot: 'var(--house-green)',
    activeClass:
      'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'PURPLE',
    label: 'Purple House',
    dot: 'var(--house-purple)',
    activeClass:
      'border-purple-500/45 bg-purple-500/12 text-purple-700 dark:text-purple-300',
  },
];

const ALL_HOUSES: House[] = ['RED', 'BLUE', 'GREEN', 'PURPLE'];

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
  const [deadline, setDeadline] = useState('');
  const [error, setError] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
          : 'Failed to post opportunity';
      setError(msg);
    },
  });

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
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

  const toggleHouse = (house: House) => {
    const next = new Set(targetHouses);
    if (next.has(house)) next.delete(house);
    else next.add(house);

    if (next.size === 0) return;
    setTargetHouses(next);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim() || !description.trim() || !externalUrl.trim()) {
      setError('Please fill in headline, mission details, and external URL.');
      return;
    }

    try {
      new URL(externalUrl.trim());
    } catch {
      setError('Please provide a valid full URL (e.g. https://ctftime.org/…).');
      return;
    }

    createMutation.mutate({
      title: title.trim(),
      description: description.trim(),
      externalUrl: externalUrl.trim(),
      type,
      image,
      targetHouses: Array.from(targetHouses),
      deadline: deadline ? new Date(deadline).toISOString() : null,
    });
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20';

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-5 font-sans">
      <button
        type="button"
        onClick={() => navigate('/opportunities')}
        className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
      >
        <ArrowLeft size={14} />
        <span>Back to Headquarters</span>
      </button>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-border bg-card p-6 sm:p-8 flex flex-col gap-6 text-card-foreground"
      >
        <div className="flex items-start gap-3.5 border-b border-border pb-5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
            <Compass01Icon size={22} />
          </div>
          <div>
            <h1 className="font-display-condensed text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground leading-none">
              Post an Opportunity
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Broadcast a CTF, bug bounty, internship, or workshop to department houses.
            </p>
          </div>
        </div>

        {error ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Headline */}
        <div className="space-y-1.5">
          <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Headline *
          </label>
          <input
            type="text"
            placeholder="e.g. Google CTF 2026 Qualifiers — Forming 4-Operative Squad"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${inputClass} font-semibold`}
          />
        </div>

        {/* Mission Details */}
        <div className="space-y-1.5">
          <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Mission Brief &amp; Eligibility *
          </label>
          <textarea
            placeholder="Share scope, prerequisites, team size, prize pool, or faculty coordinator notes…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${inputClass} min-h-[140px] resize-y leading-relaxed`}
          />
        </div>

        {/* External URL + Deadline */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Official Registration / Brief URL *
            </label>
            <div className="relative">
              <Link2
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="url"
                placeholder="https://…"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                className={`${inputClass} pl-9 font-mono text-xs`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Registration Deadline (Optional)
            </label>
            <div className="relative">
              <Calendar
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={`${inputClass} pl-9 font-mono text-xs tabular-nums`}
              />
            </div>
          </div>
        </div>

        {/* Category Select (with visible chevron!) + Target Houses */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Category
            </label>
            <div className="relative">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as OpportunityType)}
                className={`${inputClass} appearance-none pr-10 font-medium cursor-pointer`}
              >
                {OPPORTUNITY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                Target Houses ({targetHouses.size}/4)
              </label>
              {targetHouses.size < 4 ? (
                <button
                  type="button"
                  onClick={() => setTargetHouses(new Set(ALL_HOUSES))}
                  className="font-mono text-[11px] font-semibold text-[#FF5400] hover-fine:hover:underline cursor-pointer"
                >
                  Select all
                </button>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {HOUSE_OPTIONS.map((h) => {
                const isSelected = targetHouses.has(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHouse(h.id)}
                    className={cn(
                      'inline-flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.98]',
                      isSelected
                        ? h.activeClass
                        : 'border-border bg-secondary/35 text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground',
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full"
                        style={{ backgroundColor: h.dot }}
                      />
                      <span>{h.label}</span>
                    </span>
                    {isSelected ? <Check size={13} strokeWidth={2.5} /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Optional Cover Image */}
        <div className="space-y-2">
          <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Cover Banner (Optional)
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
              className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border-2 border-dashed border-border bg-secondary/25 px-5 py-4 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/55 hover-fine:hover:text-foreground"
            >
              <ImageIcon size={17} className="text-[#FF5400]" />
              <span>Upload cover banner (JPEG / PNG)</span>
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

        {/* Submit Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-5">
          <button
            type="button"
            onClick={() => navigate('/opportunities')}
            className="h-10 rounded-full border border-border bg-card px-5 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={
              createMutation.isPending ||
              !title.trim() ||
              !description.trim() ||
              !externalUrl.trim()
            }
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#FF5400] px-6 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send size={14} />
            <span>
              {createMutation.isPending ? 'Publishing…' : 'Publish opportunity'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default OpportunityCompose;
