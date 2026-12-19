import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { ShieldCheckIcon } from '@/components/icons/huge';
import { CryptidStrobeSpinner } from '@/components/opensourceui';
import { HOUSE_PALETTE } from '@/lib/houses';
import { api } from '../lib/api';
import { cn } from '@/lib/cn';

export type HouseType = 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';

export interface HouseTransferModalProps {
  currentHouse: HouseType;
  onClose: () => void;
  onSuccess: () => void;
}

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
  const [reasonTouched, setReasonTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const trimmedLen = reason.trim().length;
  const showShortWarning = reasonTouched && trimmedLen < 10;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReasonTouched(true);
    if (trimmedLen < 10) {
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
      closeTimerRef.current = window.setTimeout(() => {
        onSuccess();
        onClose();
      }, 1400);
    } catch (err: unknown) {
      const msg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { error?: string } } }).response
          ?.data?.error === 'string'
          ? (err as { response: { data: { error: string } } }).response.data
              .error
          : 'Could not submit transfer request. Check your reason and try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          if (submitted) onSuccess();
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border max-h-[90vh] flex flex-col">
        {submitted ? (
          <div className="flex flex-col items-center justify-center text-center p-10">
            <div className="mb-4 flex size-14 items-center justify-center rounded-full border border-house-green/30 bg-house-green/12 text-house-green">
              <CheckCircle2 size={28} />
            </div>
            <DialogTitle className="font-display-condensed text-2xl font-bold text-foreground mb-1.5">
              Transfer request <span className="italic text-house-green">sent</span>.
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Your house transfer request has been sent to faculty for review.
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
                  <DialogTitle className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                    Request house <span className="italic text-[#FF5400]">transfer</span>.
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    Request to move to another house for faculty approval.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-6 overflow-y-auto flex flex-col gap-5"
            >
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/45 p-3 text-xs text-muted-foreground leading-relaxed">
                <Info size={15} className="mt-0.5 shrink-0 text-[#FF5400]" />
                <p>
                  <strong className="text-foreground">Policy:</strong> Transfers require faculty sign-off. Your accumulated term points carry over to the destination house leaderboard upon approval.
                </p>
              </div>

              <div>
                <span
                  id="house-transfer-destination-label"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2"
                >
                  Destination House
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="house-transfer-destination-label"
                  className="flex flex-col gap-2"
                >
                  {availableHouses.map((houseKey) => {
                    const entry = HOUSE_PALETTE[houseKey];
                    const isSelected = targetHouse === houseKey;

                    return (
                      <button
                        key={houseKey}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setTargetHouse(houseKey)}
                        style={
                          isSelected
                            ? {
                                backgroundColor: entry.surface,
                                borderColor: entry.border,
                                boxShadow: `0 0 0 2px ${entry.ring}`,
                              }
                            : undefined
                        }
                        className={cn(
                          'flex items-center justify-between rounded-xl border p-3 text-left cursor-pointer transition-[border-color,background-color,box-shadow] duration-150 ease-[var(--ease-out)]',
                          !isSelected &&
                            'border-border bg-card hover-fine:hover:bg-secondary/50',
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: entry.color }}
                            className="mt-1.5 size-2 shrink-0 rounded-full"
                          />
                          <div>
                            <div
                              style={
                                isSelected ? { color: entry.color } : undefined
                              }
                              className={cn(
                                'text-sm font-semibold',
                                !isSelected && 'text-foreground',
                              )}
                            >
                              {entry.name}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {entry.domain}
                            </div>
                          </div>
                        </div>

                        <div
                          style={
                            isSelected
                              ? {
                                  borderColor: entry.color,
                                  backgroundColor: entry.color,
                                }
                              : undefined
                          }
                          className={cn(
                            'flex size-4 shrink-0 items-center justify-center rounded-full border',
                            !isSelected && 'border-border',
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
                      showShortWarning
                        ? 'text-house-red'
                        : 'text-muted-foreground',
                    )}
                  >
                    Min 10 chars · {reason.length}/500
                  </span>
                </div>
                <textarea
                  id="house-transfer-reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (error) setError(null);
                  }}
                  onBlur={() => setReasonTouched(true)}
                  aria-invalid={showShortWarning || undefined}
                  maxLength={500}
                  rows={3}
                  placeholder="Describe your research focus, project alignment, or track shift (min 10 characters)…"
                  className={cn(
                    'w-full resize-none rounded-xl border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20',
                    showShortWarning ? 'border-house-red' : 'border-border',
                  )}
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-house-red/25 bg-house-red/10 p-3 text-xs font-medium text-house-red"
                >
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
                  disabled={loading || trimmedLen < 10}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[#0A0A0A] px-5 text-xs font-semibold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <CryptidStrobeSpinner size={13} aria-hidden />
                  ) : null}
                  <span>{loading ? 'Submitting…' : 'Request transfer'}</span>
                  {!loading ? <ArrowRight size={14} /> : null}
                </button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
