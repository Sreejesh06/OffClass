import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { ShieldCheckIcon } from '@/components/icons/huge';
import { api } from '../lib/api';
import { cn } from '@/lib/cn';

export type HouseType = 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';

export interface HouseTransferModalProps {
  currentHouse: HouseType;
  onClose: () => void;
  onSuccess: () => void;
}

interface HouseStyleSpec {
  label: string;
  desc: string;
  dotColor: string;
  selectedCard: string;
  selectedTitle: string;
  radioActive: string;
}

const HOUSE_DETAILS: Record<HouseType, HouseStyleSpec> = {
  RED: {
    label: 'Red House',
    desc: 'Penetration Testing & Offensive Security',
    dotColor: 'var(--house-red)',
    selectedCard:
      'border-rose-500/45 bg-rose-500/[0.08] ring-2 ring-rose-500/25',
    selectedTitle: 'text-rose-600 dark:text-rose-400',
    radioActive: 'border-rose-600 bg-rose-600 dark:border-rose-400 dark:bg-rose-400',
  },
  BLUE: {
    label: 'Blue House',
    desc: 'Defensive Security & Incident Response',
    dotColor: 'var(--house-blue)',
    selectedCard:
      'border-blue-500/45 bg-blue-500/[0.08] ring-2 ring-blue-500/25',
    selectedTitle: 'text-blue-600 dark:text-blue-400',
    radioActive: 'border-blue-600 bg-blue-600 dark:border-blue-400 dark:bg-blue-400',
  },
  GREEN: {
    label: 'Green House',
    desc: 'Secure Architecture & DevSecOps',
    dotColor: 'var(--house-green)',
    selectedCard:
      'border-emerald-500/45 bg-emerald-500/[0.08] ring-2 ring-emerald-500/25',
    selectedTitle: 'text-emerald-600 dark:text-emerald-400',
    radioActive: 'border-emerald-600 bg-emerald-600 dark:border-emerald-400 dark:bg-emerald-400',
  },
  PURPLE: {
    label: 'Purple House',
    desc: 'Threat Intelligence, OSINT & Cryptography',
    dotColor: 'var(--house-purple)',
    selectedCard:
      'border-purple-500/45 bg-purple-500/[0.08] ring-2 ring-purple-500/25',
    selectedTitle: 'text-purple-600 dark:text-purple-400',
    radioActive: 'border-purple-600 bg-purple-600 dark:border-purple-400 dark:bg-purple-400',
  },
};

const ALL_HOUSES: HouseType[] = ['RED', 'BLUE', 'GREEN', 'PURPLE'];

export function HouseTransferModal({
  currentHouse,
  onClose,
  onSuccess,
}: HouseTransferModalProps) {
  const availableHouses = ALL_HOUSES.filter((h) => h !== currentHouse);
  const [targetHouse, setTargetHouse] = useState<HouseType>(
    availableHouses[0] || 'BLUE',
  );
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 10) {
      setError('Please provide a reason of at least 10 characters.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await api.post('/users/me/house-transfer', {
        targetHouse,
        reason: reason.trim(),
      });
      setSubmitted(true);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1400);
    } catch (err: unknown) {
      const msg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { error?: string } } }).response?.data?.error === 'string'
          ? (err as { response: { data: { error: string } } }).response.data.error
          : 'Failed to submit transfer request.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border max-h-[90vh] flex flex-col">
        {submitted ? (
          <div className="flex flex-col items-center justify-center text-center p-10">
            <div className="mb-4 flex size-14 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={28} />
            </div>
            <DialogTitle className="font-display-condensed text-2xl font-extrabold text-foreground mb-1.5">
              Transfer Ticket Logged
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Your house transfer request has been routed to department faculty for review.
            </DialogDescription>
          </div>
        ) : (
          <>
            <DialogHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
                  <ShieldCheckIcon size={18} />
                </div>
                <div>
                  <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                    Request House Transfer
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    Submit a specialization transfer ticket for faculty approval.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form
              onSubmit={handleSubmit}
              className="p-6 overflow-y-auto flex flex-col gap-5"
            >
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/45 p-3 text-xs text-muted-foreground leading-relaxed">
                <Info size={15} className="mt-0.5 shrink-0 text-[#FF5400]" />
                <p>
                  <strong className="text-foreground">Policy:</strong> Transfers require faculty sign-off. Your accumulated term points carry over to the destination house leaderboard upon approval.
                </p>
              </div>

              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
                  Destination House
                </label>
                <div className="flex flex-col gap-2">
                  {availableHouses.map((houseKey) => {
                    const info = HOUSE_DETAILS[houseKey];
                    const isSelected = targetHouse === houseKey;

                    return (
                      <button
                        key={houseKey}
                        type="button"
                        onClick={() => setTargetHouse(houseKey)}
                        className={cn(
                          'flex items-center justify-between rounded-xl border p-3 text-left cursor-pointer transition-[border-color,background-color,box-shadow] duration-150 ease-[var(--ease-out)]',
                          isSelected
                            ? info.selectedCard
                            : 'border-border bg-card hover-fine:hover:bg-secondary/50',
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: info.dotColor }}
                            className="mt-1.5 size-2 shrink-0 rounded-full"
                          />
                          <div>
                            <div
                              className={cn(
                                'text-sm font-semibold',
                                isSelected ? info.selectedTitle : 'text-foreground',
                              )}
                            >
                              {info.label}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {info.desc}
                            </div>
                          </div>
                        </div>

                        <div
                          className={cn(
                            'flex size-4 shrink-0 items-center justify-center rounded-full border',
                            isSelected ? info.radioActive : 'border-border',
                          )}
                        >
                          {isSelected ? (
                            <span className="size-1.5 rounded-full bg-white dark:bg-[#100F0E]" />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-end justify-between mb-1.5">
                  <label
                    htmlFor="house-transfer-reason"
                    className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                  >
                    Academic / Track Reason
                  </label>
                  <span
                    className={cn(
                      'font-mono text-[11px] font-semibold tabular-nums',
                      reason.trim().length < 10
                        ? 'text-rose-500'
                        : 'text-muted-foreground',
                    )}
                  >
                    {reason.length}/500
                  </span>
                </div>
                <textarea
                  id="house-transfer-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Describe your research focus, project alignment, or track shift (min 10 characters)…"
                  className="w-full resize-none rounded-xl border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20"
                />
              </div>

              {error ? (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="h-9 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || reason.trim().length < 10}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[#0A0A0A] px-5 text-xs font-semibold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <span>{loading ? 'Submitting…' : 'Submit ticket'}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
