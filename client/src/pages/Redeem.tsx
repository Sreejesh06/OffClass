import { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Edit3,
  Gift,
  Lock,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '../lib/utils';
import { getHousePalette } from '@/lib/houses';
import { AestheticBackground } from '@/components/AestheticBackground';
import {
  CopyButton,
  CryptidCipherLoader,
  HoldToConfirmButton,
  ProgressRingCard,
} from '@/components/opensourceui';
import { Award01Icon, SparklesIcon } from '@/components/icons/huge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../components/ui/dialog';
import { Button } from '../components/ui/button';
import { ManagePerkModal } from '../components/ManagePerkModal';

interface Perk {
  id: string;
  name: string;
  description: string;
  cost: number;
  quantityRemaining: number | null;
  claimLimit?: number | null;
  isActive: boolean;
}

export function Redeem() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedPerk, setSelectedPerk] = useState<Perk | null>(null);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [perkToEdit, setPerkToEdit] = useState<Perk | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [status, setStatus] = useState<
    'idle' | 'confirm' | 'processing' | 'success' | 'error'
  >('idle');
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [claimedTicketCode, setClaimedTicketCode] = useState<string | null>(null);
  const [redeemErrorMsg, setRedeemErrorMsg] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/perks/${id}`),
    onSuccess: () => {
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ['perks'] });
    },
  });

  const { data: catalogueData, isLoading } = useQuery({
    queryKey: ['perks'],
    queryFn: async () => {
      const res = await api.get('/perks');
      return res.data as { items?: Perk[] };
    },
  });

  const catalogue: Perk[] = useMemo(
    () => catalogueData?.items ?? [],
    [catalogueData?.items],
  );
  const userPoints = user?.points || 0;
  const housePalette = getHousePalette(user?.house);
  const isStaff = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const unlockStats = useMemo(() => {
    const inStockItems = catalogue.filter(
      (p) => p.quantityRemaining === null || p.quantityRemaining > 0,
    );
    if (inStockItems.length === 0) {
      return { unlockedCount: 0, totalCount: 0, ratioPct: 0, nextTarget: null as Perk | null };
    }
    const unlockedCount = inStockItems.filter((p) => userPoints >= p.cost).length;
    const lockedSorted = inStockItems
      .filter((p) => userPoints < p.cost)
      .sort((a, b) => a.cost - b.cost);
    const ratioPct = Math.round((unlockedCount / inStockItems.length) * 100);
    return {
      unlockedCount,
      totalCount: inStockItems.length,
      ratioPct,
      nextTarget: lockedSorted[0] ?? null,
    };
  }, [catalogue, userPoints]);

  const redeemMutation = useMutation({
    mutationFn: async ({
      id,
      idempotencyKey: key,
    }: {
      id: string;
      idempotencyKey: string;
    }) => {
      const res = await api.post(`/perks/${id}/redeem`, { idempotencyKey: key });
      return res.data as {
        ticketCode?: string;
        redemption?: { ticketCode?: string };
      };
    },
    onSuccess: (data) => {
      const code = data?.ticketCode || data?.redemption?.ticketCode || null;
      setClaimedTicketCode(code);
      setRedeemErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['perks'] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['ledger'] });
      setStatus('success');
    },
    onError: (err: unknown) => {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setRedeemErrorMsg(
        maybeAxios?.response?.data?.error ||
          'We could not complete this redemption. Zero points were deducted from your balance.',
      );
      setStatus('error');
    },
  });

  const handleSelect = (perk: Perk) => {
    const isAvailable =
      perk.quantityRemaining === null || perk.quantityRemaining > 0;
    if (!isAvailable || userPoints < perk.cost) return;
    setSelectedPerk(perk);
    setClaimedTicketCode(null);
    setRedeemErrorMsg(null);
    setStatus('confirm');
    setIdempotencyKey(crypto.randomUUID());
  };

  const handleConfirm = () => {
    if (!selectedPerk) return;
    setStatus('processing');
    redeemMutation.mutate({ id: selectedPerk.id, idempotencyKey });
  };

  const handleReset = () => {
    setStatus('idle');
    setSelectedPerk(null);
    setClaimedTicketCode(null);
    setRedeemErrorMsg(null);
  };

  const isOpen = status !== 'idle';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-7 font-sans">
      {/* ── Architectural Obsidian Header ─────────────────────────────────── */}
      <header className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0B0A09] px-6 py-8 text-[#F4EFEA] sm:px-10 sm:py-10">
        {housePalette ? (
          <>
            <img
              src={housePalette.artwork}
              alt=""
              aria-hidden="true"
              style={{ objectPosition: housePalette.artworkPosition }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-88"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/90 via-[#0B0A09]/56 to-[#0B0A09]/22"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/40 to-[#0B0A09]/14"
            />
            <div
              aria-hidden="true"
              style={{ backgroundColor: housePalette.darkHex }}
              className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
            />
          </>
        ) : (
          <>
            <AestheticBackground variant="hero" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/72 via-[#0B0A09]/38 to-transparent"
            />
          </>
        )}

        <div className="relative z-10 flex flex-col gap-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
              <SparklesIcon size={14} className="text-[#FF7A38]" />
              SECE Cybersecurity &middot; Department Perks &amp; Academic Privileges
            </span>

            {isStaff ? (
              <button
                type="button"
                onClick={() => {
                  setPerkToEdit(null);
                  setIsManageModalOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F4EFEA] px-4 py-2 font-sans text-xs font-semibold text-[#100F0E] transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.98]"
              >
                <Plus size={14} strokeWidth={2.5} />
                <span>Add perk</span>
              </button>
            ) : null}
          </div>

          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-3">
              <h1 className="font-display-condensed text-4xl font-bold leading-[1.0] tracking-[-0.024em] text-[#F4EFEA] sm:text-5xl">
                Department <span className="italic text-[#F4EFEA]/85">perks</span> &amp; bounties.
              </h1>
              <p className="max-w-[58ch] text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
                Redeem earned term points for CTF priority slots, on-duty academic passes, digital profile badges, and placement referrals. Every redemption is logged on the department ledger.
              </p>
            </div>

            <div className="shrink-0 border-t border-white/12 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8 lg:text-right">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B5AEA7]">
                Available Balance
              </span>
              <div className="mt-1 flex items-baseline gap-1.5 lg:justify-end">
                <span
                  className="font-display-condensed text-4xl font-bold tabular-nums sm:text-5xl"
                  style={{ color: housePalette?.darkHex ?? '#FF7A38' }}
                >
                  {userPoints.toLocaleString()}
                </span>
                <span className="font-mono text-xs font-semibold text-[#B5AEA7]">
                  pts
                </span>
              </div>
              {housePalette ? (
                <span className="mt-1 block font-mono text-[11px] text-[#B5AEA7]">
                  {housePalette.name} &middot; {unlockStats.unlockedCount}/{unlockStats.totalCount} unlocked
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* ── Endowed Progress Summary Strip ────────────────────────────────── */}
      <section aria-label="Catalogue unlock progress">
        <ProgressRingCard
          compact
          title="Catalogue Unlocked"
          subtitle={
            unlockStats.nextTarget
              ? `${Math.max(0, unlockStats.nextTarget.cost - userPoints).toLocaleString()} pts away from "${unlockStats.nextTarget.name}"`
              : unlockStats.totalCount > 0
                ? 'Every active department perk is unlocked!'
                : 'Checking active perks…'
          }
          progress={unlockStats.ratioPct}
          valueText={`${unlockStats.unlockedCount}/${unlockStats.totalCount}`}
          progressLabel="Unlocked"
          ringStartColor="#FF5400"
          ringEndColor={housePalette?.color ?? '#FF7A33'}
          stages={
            unlockStats.nextTarget
              ? [
                  {
                    label: `Next: ${unlockStats.nextTarget.name}`,
                    value: Math.min(
                      100,
                      Math.round(
                        (userPoints / Math.max(1, unlockStats.nextTarget.cost)) *
                          100,
                      ),
                    ),
                    displayValue: `${Math.min(
                      100,
                      Math.round(
                        (userPoints / Math.max(1, unlockStats.nextTarget.cost)) *
                          100,
                      ),
                    )}%`,
                    color: 'bg-[#FF5400]',
                  },
                ]
              : []
          }
        />
      </section>

      {/* ── Catalogue Grid ────────────────────────────────────────────────── */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <CryptidCipherLoader
            label="Department Perks"
            phrases={[
              'Loading perks catalogue…',
              'Checking seasonal ledger balance…',
              'Verifying available stock…',
            ]}
          />
        </div>
      ) : catalogue.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card py-16 px-6 text-center">
          <p className="text-sm font-medium text-muted-foreground">
            No perks have been published to the catalogue yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {catalogue.map((perk) => {
            const isAvailable =
              perk.quantityRemaining === null || perk.quantityRemaining > 0;
            const canAfford = userPoints >= perk.cost;
            const disabled = !isAvailable || !canAfford;
            const unlockPct =
              perk.cost <= 0
                ? 100
                : Math.min(100, Math.round((userPoints / perk.cost) * 100));
            const pointsNeeded = Math.max(0, perk.cost - userPoints);
            const isLowStock =
              perk.quantityRemaining !== null &&
              perk.quantityRemaining > 0 &&
              perk.quantityRemaining <= 5;
            const isConfirmingDelete = confirmDeleteId === perk.id;

            return (
              <article
                key={perk.id}
                className={cn(
                  'flex flex-col justify-between rounded-2xl border bg-card p-6 text-card-foreground transition-[transform,border-color,box-shadow] duration-150 ease-[var(--ease-out)]',
                  canAfford && isAvailable
                    ? 'border-border hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-[#FF5400]/50 shadow-[0_1px_3px_rgba(13,13,13,0.04)]'
                    : 'border-border bg-card',
                )}
              >
                <div>
                  {/* Top Row: Cost Pill + Stock Badge */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold tabular-nums',
                        canAfford && isAvailable
                          ? 'border-[#FF5400]/30 bg-[#FF5400]/10 text-[#C2410C] dark:text-[#FF7A38]'
                          : 'border-border bg-secondary text-foreground',
                      )}
                    >
                      <Award01Icon size={14} />
                      {perk.cost.toLocaleString()} pts
                    </span>

                    {!isAvailable ? (
                      <span className="rounded-full border border-house-red/30 bg-house-red/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-house-red">
                        Out of stock
                      </span>
                    ) : perk.quantityRemaining === null ? (
                      <span className="rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                        Open stock
                      </span>
                    ) : (
                      <span
                        className={cn(
                          'rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums',
                          isLowStock
                            ? 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber'
                            : 'border-border bg-secondary/60 text-muted-foreground',
                        )}
                      >
                        {perk.quantityRemaining.toLocaleString()} remaining
                      </span>
                    )}
                  </div>

                  {/* Title & Description */}
                  <h2 className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                    {perk.name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {perk.description}
                  </p>
                  {typeof perk.claimLimit === 'number' ? (
                    <span className="mt-2.5 inline-flex items-center rounded-md border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                      Limit {perk.claimLimit} per student
                    </span>
                  ) : null}
                </div>

                {/* Bottom: Endowed Progress Meter + CTA */}
                <div className="mt-6 pt-4 border-t border-border space-y-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-muted-foreground">
                        {!isAvailable ? (
                          'Inventory exhausted'
                        ) : canAfford ? (
                          <span className="font-semibold text-house-green">
                            {userPoints.toLocaleString()} / {perk.cost.toLocaleString()} pts · Unlocked
                          </span>
                        ) : (
                          <span>
                            <strong className="text-foreground">
                              {userPoints.toLocaleString()}
                            </strong>{' '}
                            / {perk.cost.toLocaleString()} pts ·{' '}
                            <span className="font-semibold text-[#C2410C] dark:text-[#FF7A38]">
                              {pointsNeeded.toLocaleString()} pts to unlock
                            </span>
                          </span>
                        )}
                      </span>
                      <span className="font-semibold text-foreground">
                        {unlockPct}%
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn(
                          'h-full w-full origin-left rounded-full transition-transform duration-200 ease-[var(--ease-out)]',
                          !isAvailable
                            ? 'bg-muted-foreground/30'
                            : canAfford
                              ? 'bg-house-green'
                              : 'bg-[#FF5400]',
                        )}
                        style={{ transform: `scaleX(${unlockPct / 100})` }}
                      />
                    </div>
                  </div>

                  {isConfirmingDelete && isStaff ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-house-red/30 bg-house-red/[0.06] p-2.5">
                      <HoldToConfirmButton
                        label="Hold to delete"
                        holdingLabel="Keep holding…"
                        confirmedLabel="Deleted"
                        holdDurationMs={1200}
                        variant="destructive"
                        disabled={deleteMutation.isPending}
                        onConfirm={() => deleteMutation.mutate(perk.id)}
                        className="h-9 px-3.5 text-xs flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-9 rounded-full border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover-fine:hover:text-foreground cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelect(perk)}
                        disabled={disabled}
                        className={cn(
                          'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-[transform,background-color,color,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97]',
                          canAfford && isAvailable
                            ? 'cursor-pointer bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] hover-fine:hover:opacity-90'
                            : 'cursor-not-allowed border border-border bg-secondary/65 text-muted-foreground',
                        )}
                      >
                        {!isAvailable ? (
                          <span>Out of stock</span>
                        ) : canAfford ? (
                          <>
                            <Gift size={15} />
                            <span>Redeem perk</span>
                          </>
                        ) : (
                          <>
                            <Lock size={14} />
                            <span className="tabular-nums">
                              {pointsNeeded.toLocaleString()} more pts needed
                            </span>
                          </>
                        )}
                      </button>

                      {isStaff ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPerkToEdit(perk);
                              setIsManageModalOpen(true);
                            }}
                            aria-label={`Edit ${perk.name}`}
                            className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(perk.id)}
                            aria-label={`Delete ${perk.name}`}
                            className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-150 hover-fine:hover:border-house-red/35 hover-fine:hover:bg-house-red/10 hover-fine:hover:text-house-red"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      ) : null}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── Redemption Confirmation & 3-Step Fulfillment Dialog ───────────── */}
      <Dialog open={isOpen} onOpenChange={(open: boolean) => !open && handleReset()}>
        <DialogContent className="sm:max-w-md bg-card text-card-foreground border-border">
          {status === 'confirm' && selectedPerk ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                  Confirm perk <span className="italic text-[#FF5400]">redemption</span>.
                </DialogTitle>
                <DialogDescription className="pt-1 text-sm text-muted-foreground">
                  Spend{' '}
                  <strong className="font-mono font-semibold text-[#C2410C] dark:text-[#FF7A38] tabular-nums">
                    {selectedPerk.cost.toLocaleString()} pts
                  </strong>{' '}
                  on <strong className="text-foreground">{selectedPerk.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              {/* Balance Summary */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-secondary/45 p-3 font-mono text-xs tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    Balance
                  </span>
                  <span className="font-bold text-foreground">
                    {userPoints.toLocaleString()} pts
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    Cost
                  </span>
                  <span className="font-bold text-house-red">
                    -{selectedPerk.cost.toLocaleString()} pts
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    After
                  </span>
                  <span className="font-bold text-house-green">
                    {(userPoints - selectedPerk.cost).toLocaleString()} pts
                  </span>
                </div>
              </div>

              {/* 3-Step Fulfillment Timeline */}
              <div className="rounded-xl border border-border bg-secondary/25 p-4 space-y-3">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  3-Step Fulfillment Pipeline
                </span>
                <ol className="space-y-2.5 text-xs">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#FF5400] font-mono text-[10px] font-bold text-white tabular-nums">
                      1
                    </span>
                    <div>
                      <span className="font-semibold text-foreground">
                        Points reserved on ledger
                      </span>
                      <p className="text-muted-foreground">
                        Atomic deduction protected by idempotency key so double-spends cannot occur.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-[10px] font-bold text-foreground tabular-nums">
                      2
                    </span>
                    <div>
                      <span className="font-semibold text-foreground">
                        Faculty queue review
                      </span>
                      <p className="text-muted-foreground">
                        Department faculty sign off on academic passes, CTF slots, or inventory.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-[10px] font-bold text-foreground tabular-nums">
                      3
                    </span>
                    <div>
                      <span className="font-semibold text-foreground">
                        Approved &amp; fulfilled
                      </span>
                      <p className="text-muted-foreground">
                        Status updates in your notifications &amp; permanent audit log.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={handleReset} className="flex-1">
                  Cancel
                </Button>
                <Button onClick={handleConfirm} className="flex-1 bg-[#FF5400] text-white hover-fine:hover:bg-[#E04800]">
                  Confirm redemption
                </Button>
              </DialogFooter>
            </>
          ) : null}

          {status === 'processing' ? (
            <div className="flex flex-col items-center justify-center py-8 gap-4 text-center">
              <CryptidCipherLoader
                size="sm"
                label="Atomic Ledger"
                phrases={[
                  'Recording ledger transaction…',
                  'Verifying idempotency lock…',
                ]}
              />
              <div className="space-y-1">
                <DialogTitle className="font-display-condensed text-2xl font-bold text-foreground">
                  Recording ledger <span className="italic text-[#FF5400]">transaction</span>…
                </DialogTitle>
                <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  Idempotency ID: {idempotencyKey}
                </div>
              </div>
            </div>
          ) : null}

          {status === 'success' && selectedPerk ? (
            <div className="flex flex-col items-center text-center py-6 gap-4">
              <div className="flex size-14 items-center justify-center rounded-full border border-house-green/30 bg-house-green/12 text-house-green">
                <CheckCircle2 className="size-8" />
              </div>
              <div className="space-y-1.5">
                <DialogTitle className="font-display-condensed text-2xl font-bold text-foreground">
                  Redemption <span className="italic text-house-green">queued</span>.
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  Your request for{' '}
                  <strong className="text-foreground">{selectedPerk.name}</strong>{' '}
                  has been recorded on the ledger and routed to the faculty fulfillment queue.
                </DialogDescription>
              </div>
              {claimedTicketCode ? (
                <div className="w-full rounded-xl border border-border bg-secondary/50 p-3.5 space-y-2">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Claim Ticket Code (Present to Faculty)
                  </span>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
                    <code className="truncate font-mono text-xs font-bold text-foreground tabular-nums select-all">
                      {claimedTicketCode}
                    </code>
                    <CopyButton
                      value={claimedTicketCode}
                      size="sm"
                      label="Copy"
                      copiedLabel="Copied"
                    />
                  </div>
                </div>
              ) : null}
              <Button onClick={handleReset} className="w-full mt-2">
                Done
              </Button>
            </div>
          ) : null}

          {status === 'error' ? (
            <div className="flex flex-col items-center text-center py-6 gap-4">
              <div className="flex size-14 items-center justify-center rounded-full border border-house-red/30 bg-house-red/12 text-house-red">
                <XCircle className="size-8" />
              </div>
              <div className="space-y-1.5">
                <DialogTitle className="font-display-condensed text-2xl font-bold text-foreground">
                  Transaction <span className="italic text-house-red">aborted</span>.
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  {redeemErrorMsg ||
                    'We could not complete this redemption. Zero points were deducted from your balance.'}
                </DialogDescription>
              </div>
              <div className="flex gap-2.5 w-full mt-2">
                <Button variant="outline" onClick={handleReset} className="flex-1">
                  Cancel
                </Button>
                <Button variant="destructive" onClick={handleConfirm} className="flex-1">
                  Retry
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ManagePerkModal
        isOpen={isManageModalOpen}
        onClose={() => setIsManageModalOpen(false)}
        perk={perkToEdit}
      />
    </div>
  );
}
