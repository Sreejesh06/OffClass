import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface Transaction {
  id?: string;
  createdAt: string;
  delta: number;
  reason: string;
}

export interface TransactionHistoryProps {
  transactions: Transaction[];
  filterType?: 'ACHIEVEMENTS' | 'ACTIVITY' | 'ALL';
}

export function TransactionHistory({
  transactions,
  filterType = 'ALL',
}: TransactionHistoryProps) {
  const isAchievement = (reason: string) => {
    const r = reason.toLowerCase();
    return (
      !r.includes('manual adjustment') &&
      !r.includes('sync') &&
      !r.includes('certificate approved') &&
      !r.includes('certificate removed') &&
      !r.includes('redeemed') &&
      !r.includes('refund') &&
      !r.includes('discipline') &&
      !r.includes('purchased')
    );
  };

  const filtered = (transactions || []).filter((tx) => {
    if (filterType === 'ACHIEVEMENTS') return isAchievement(tx.reason);
    if (filterType === 'ACTIVITY') return !isAchievement(tx.reason);
    return true;
  });

  if (filtered.length === 0) {
    return (
      <div className="w-full rounded-xl border border-dashed border-border bg-secondary/30 py-8 px-4 text-center">
        <p className="text-sm text-muted-foreground">
          {filterType === 'ACHIEVEMENTS'
            ? 'No achievement entries yet. Submit an achievement to see it here.'
            : 'No point history yet. Earn points by linking platforms or uploading a certificate.'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-2">
      {filtered.map((tx, idx) => {
        const isPositive = tx.delta >= 0;
        const formattedDelta = `${isPositive ? '+' : ''}${tx.delta.toLocaleString()} pts`;
        const formattedDate = new Date(tx.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });

        return (
          <div
            key={tx.id ?? `${tx.createdAt}-${tx.reason}-${idx}`}
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/70"
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex size-6 shrink-0 items-center justify-center rounded-full border',
                  isPositive
                    ? 'border-house-green/25 bg-house-green/10 text-house-green'
                    : 'border-house-red/25 bg-house-red/10 text-house-red',
                )}
              >
                {isPositive ? (
                  <ArrowUpRight size={13} strokeWidth={2.4} />
                ) : (
                  <ArrowDownRight size={13} strokeWidth={2.4} />
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {tx.reason}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {formattedDate}
                </p>
              </div>
            </div>

            <span
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums',
                isPositive
                  ? 'border-house-green/25 bg-house-green/10 text-house-green'
                  : 'border-house-red/25 bg-house-red/10 text-house-red',
              )}
            >
              {formattedDelta}
            </span>
          </div>
        );
      })}
    </div>
  );
}
