import { useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, Check, ChevronDown, Trash2, Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { TrophyIcon } from '@/components/icons/huge';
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

export function AchievementModal({
  onClose,
  onSuccess,
  initialTitle,
  opportunityId,
}: AchievementModalProps) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    title: initialTitle || '',
    category: 'HACKATHON' as AchievementCategory,
    position: '',
    date: '',
    semester: '',
    prize: '',
    description: '',
    images: [] as string[],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (formData.images.length >= 5) {
      setError('You can attach up to 5 evidence images.');
      return;
    }

    setIsProcessingImage(true);
    setError(null);

    const file = files[0]!;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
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

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const base64Str = canvas.toDataURL('image/jpeg', 0.8);
          setFormData((prev) => ({
            ...prev,
            images: [...prev.images, base64Str],
          }));
        }
        setIsProcessingImage(false);
      };
      img.src = event.target?.result as string;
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
    setLoading(true);
    setError(null);

    try {
      await api.post('/users/me/achievements', { ...formData, opportunityId });
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      onSuccess();
    } catch (err: unknown) {
      const msg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { error?: string } } }).response?.data?.error === 'string'
          ? (err as { response: { data: { error: string } } }).response.data.error
          : 'Failed to submit achievement';
      setError(msg);
      setLoading(false);
    }
  };

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        <DialogHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
              <TrophyIcon size={18} />
            </div>
            <div>
              <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                Log Verified Achievement
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Submit CTF wins, hackathons, or publications for faculty review &amp; on-chain anchoring.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-4">
          {opportunityId ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#FF5400]/30 bg-[#FF5400]/[0.07] px-3.5 py-2.5 text-xs font-medium text-foreground">
              <TrophyIcon size={15} className="text-[#FF5400] shrink-0" />
              <span>Linked directly to Opportunity Board dispatch for verified completion credit.</span>
            </div>
          ) : null}

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
              Event / Achievement Title *
            </label>
            <input
              required
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. DEFCON 34 Qualifiers / Smart India Hackathon"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
                Category *
              </label>
              <div className="relative">
                <select
                  required
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-9`}
                >
                  <option value="HACKATHON">Hackathon</option>
                  <option value="CTF">Capture The Flag</option>
                  <option value="COMPETITION">Competition</option>
                  <option value="PUBLICATION">Publication</option>
                  <option value="OTHER">Other</option>
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
                Date *
              </label>
              <input
                required
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
                Standing / Result *
              </label>
              <input
                required
                name="position"
                value={formData.position}
                onChange={handleChange}
                placeholder="e.g. 1st Place, Top 25"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
                Prize / Bounty (Optional)
              </label>
              <input
                name="prize"
                value={formData.prize}
                onChange={handleChange}
                placeholder="e.g. ₹25,000, CVE Credit"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
              Semester (Optional)
            </label>
            <input
              name="semester"
              value={formData.semester}
              onChange={handleChange}
              placeholder="e.g. Odd Sem 2026"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
              Verification Links &amp; Notes (Optional)
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="CTFtime scoreboard URL, repository, DOI, or write-up link…"
              rows={3}
              className={`${inputClass} resize-none`}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                Evidence Photos
              </label>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {formData.images.length} / 5 attached
              </span>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {formData.images.map((img, i) => (
                <div
                  key={i}
                  className="group relative size-20 overflow-hidden rounded-xl border border-border bg-secondary"
                >
                  <img
                    src={img}
                    alt={`Evidence ${i + 1}`}
                    className="size-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    aria-label="Remove image"
                    className="absolute inset-0 flex items-center justify-center bg-black/60 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  >
                    <Trash2 size={16} />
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
                    <span className="font-mono text-[10px]">Sizing…</span>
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
              type="file"
              accept="image/*"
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
                disabled={loading}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#FF5400] px-5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:opacity-60 cursor-pointer"
              >
                <Check size={15} strokeWidth={2.4} />
                <span>{loading ? 'Submitting…' : 'Submit for faculty review'}</span>
              </button>
            </div>
            <p className="mt-2.5 text-right text-[11px] text-muted-foreground">
              Approved achievements credit seasonal points and anchor permanently to Polygon Amoy.
            </p>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
