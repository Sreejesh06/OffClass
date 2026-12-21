import { useState, useMemo, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  Gift,
  Lock,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth, type User } from '../contexts/AuthContext';
import { cn } from '../lib/utils';
import { getHousePalette } from '@/lib/houses';
import { AestheticBackground } from '@/components/AestheticBackground';
import {
  CopyButton,
  CryptidCipherLoader,
  HoldToConfirmButton,
  ProgressRingCard,
  SegmentedToggleButton,
  ThermalReceipt,
  type ThermalReceiptRow,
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
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import {
  ManagePerkModal,
  type PerkCategory,
} from '../components/ManagePerkModal';

type SessionSlot = 'FORENOON' | 'AFTERNOON' | 'FULL_DAY';
type CategoryFilter = 'all' | 'ON_DUTY' | 'LEAVE' | 'other';
type RedeemTab = 'catalogue' | 'claims';

interface Perk {
  id: string;
  name: string;
  description: string;
  cost: number;
  quantityRemaining: number | null;
  claimLimit: number | null;
  isActive: boolean;
  category: PerkCategory;
  imageUrl: string | null;
  requiresSchedule: boolean;
  claimedByMeCount?: number;
}

interface MyRedemption {
  id: string;
  perkItemId: string;
  ticketCode: string;
  status: 'PENDING' | 'FULFILLED' | 'REJECTED';
  requestedDate: string | null;
  sessionSlot: SessionSlot | null;
  claimNote: string | null;
  reviewerNote: string | null;
  reviewedBy?: string | null;
  reviewerName?: string | null;
  createdAt: string;
  fulfilledAt: string | null;
  perkItem: {
    id: string;
    name: string;
    category: PerkCategory;
    cost: number;
    imageUrl: string | null;
    requiresSchedule: boolean;
  };
}

interface VerifiedTicket {
  ticketCode: string;
  studentName: string;
  studentRollNo?: string | null;
  studentHouse: string | null;
  perk: string;
  perkCategory: PerkCategory | string;
  cost: number;
  status: 'PENDING' | 'FULFILLED' | 'REJECTED' | string;
  requestedDate: string | null;
  sessionSlot: SessionSlot | string | null;
  claimNote: string | null;
  reviewerNote: string | null;
  reviewedBy?: string | null;
  reviewerName?: string | null;
  claimedAt: string;
  fulfilledAt: string | null;
}

interface ClaimedReceiptSnapshot {
  ticketCode: string;
  perkName: string;
  category: PerkCategory | string;
  cost: number;
  status: 'PENDING' | 'FULFILLED' | 'REJECTED' | string;
  requestedDate: string | null;
  sessionSlot: SessionSlot | string | null;
  claimNote: string | null;
  reviewerNote?: string | null;
  reviewedBy?: string | null;
  reviewerName?: string | null;
  remainingBalance?: number | null;
  claimedAt?: string;
}

const SNAPPY_SPRING = { type: 'spring' as const, stiffness: 400, damping: 30 };

const BASE_CATEGORY_FILTER_OPTIONS: ReadonlyArray<{
  id: CategoryFilter;
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'ON_DUTY', label: 'On-Duty (OD)' },
  { id: 'LEAVE', label: 'Free Leave' },
];

const SESSION_SLOT_OPTIONS: ReadonlyArray<{
  value: SessionSlot;
  label: string;
  shortLabel: string;
}> = [
  { value: 'FORENOON', label: 'Forenoon (FN)', shortLabel: 'FN' },
  { value: 'AFTERNOON', label: 'Afternoon (AN)', shortLabel: 'AN' },
  { value: 'FULL_DAY', label: 'Full Day', shortLabel: 'Full' },
];

const OD_REASON_CHIPS = [
  'CTF Competition',
  'Hackathon Build',
  'Cyber Lab Session',
  'Technical Symposium',
] as const;

const LEAVE_REASON_CHIPS = [
  'Post-CTF Recovery',
  'Personal / Medical',
  'Family Commitment',
] as const;

const GENERAL_REASON_CHIPS = [
  'CTF Competition',
  'Cyber Lab Session',
  'Department Event',
] as const;

function getCategoryMeta(category?: PerkCategory | string | null): {
  badge: string;
  cta: string;
  badgeClasses: string;
  gradient: string;
} {
  switch ((category ?? 'GENERAL').toUpperCase()) {
    case 'ON_DUTY':
      return {
        badge: 'ON-DUTY PASS',
        cta: 'Claim OD pass',
        badgeClasses: 'border-[#FF5400]/45 bg-[#1C120E]/85 text-[#FF8A50]',
        gradient: 'from-[#1C1714] via-[#3A2216] to-[#FF5400]/55',
      };
    case 'LEAVE':
      return {
        badge: 'FREE LEAVE',
        cta: 'Claim free leave',
        badgeClasses: 'border-emerald-400/40 bg-[#0D1A15]/85 text-emerald-300',
        gradient: 'from-[#131917] via-[#1D352B] to-[#10B981]/45',
      };
    case 'LAB_ACCESS':
      return {
        badge: 'LAB & CTF',
        cta: 'Redeem perk',
        badgeClasses: 'border-sky-400/40 bg-[#0E1721]/85 text-sky-300',
        gradient: 'from-[#14171D] via-[#1E2E42] to-[#3B82F6]/45',
      };
    case 'CAREER':
      return {
        badge: 'CAREER',
        cta: 'Redeem perk',
        badgeClasses: 'border-amber-400/40 bg-[#1E170D]/85 text-amber-300',
        gradient: 'from-[#141414] via-[#2A2622] to-[#F59E0B]/45',
      };
    default:
      return {
        badge: 'GENERAL',
        cta: 'Redeem perk',
        badgeClasses: 'border-white/25 bg-[#141210]/85 text-[#E5DFD8]',
        gradient: 'from-[#141210] via-[#26221E] to-[#FF5400]/35',
      };
  }
}

function isFullDayPerk(name: string): boolean {
  return /full[- ]?day/i.test(name);
}

const PERK_ASSET_VERSION = '2';

function withPerkAssetVersion(url: string): string {
  const trimmed = url.trim();
  return /^\/assets\/perks\/[^?]+$/i.test(trimmed)
    ? `${trimmed}?v=${PERK_ASSET_VERSION}`
    : trimmed;
}

function getFallbackImageForPerk(perk: Pick<Perk, 'name' | 'category'>): string {
  const fullDay = isFullDayPerk(perk.name);
  switch ((perk.category ?? 'GENERAL').toUpperCase()) {
    case 'ON_DUTY':
      return fullDay
        ? '/assets/perks/od-full-day.jpg'
        : '/assets/perks/od-half-day.jpg';
    case 'LEAVE':
      return fullDay
        ? '/assets/perks/leave-full-day.jpg'
        : '/assets/perks/leave-flex.jpg';
    case 'CAREER':
      return '/assets/perks/placement-referral.jpg';
    case 'LAB_ACCESS':
    default:
      return '/assets/perks/ctf-priority-slot.jpg';
  }
}

function formatSessionSlotLabel(slot?: SessionSlot | string | null): string | null {
  switch ((slot ?? '').toUpperCase()) {
    case 'FORENOON':
      return 'Forenoon (FN)';
    case 'AFTERNOON':
      return 'Afternoon (AN)';
    case 'FULL_DAY':
      return 'Full Day';
    default:
      return null;
  }
}

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getOffsetIsoDate(daysAhead: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysAhead);
  return formatLocalIsoDate(d);
}

function getNextMondayIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const delta = day === 1 ? 7 : (8 - day) % 7;
  d.setDate(d.getDate() + delta);
  return formatLocalIsoDate(d);
}

function formatDisplayDate(iso?: string | null): string {
  if (!iso) return 'Not scheduled';
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const parsed = dateOnlyMatch
    ? new Date(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]) - 1,
        Number(dateOnlyMatch[3]),
      )
    : new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

type ClaimOutcomeKind = 'approved' | 'self-cancelled' | 'declined' | 'pending';

function isValidSessionSlot(slot?: string | null): slot is SessionSlot {
  return slot === 'FORENOON' || slot === 'AFTERNOON' || slot === 'FULL_DAY';
}

function isSelfCancelledClaim(
  claim: Pick<ClaimedReceiptSnapshot, 'status' | 'reviewedBy' | 'reviewerNote'>,
): boolean {
  return (
    (claim.status ?? '').toUpperCase() === 'REJECTED' &&
    !claim.reviewedBy &&
    Boolean(
      claim.reviewerNote?.trim().toLowerCase().startsWith('cancelled by student'),
    )
  );
}

function getClaimOutcomeMeta(
  claim: Pick<ClaimedReceiptSnapshot, 'status' | 'reviewedBy' | 'reviewerNote'>,
): {
  label: string;
  receiptBadge: string;
  classes: string;
  kind: ClaimOutcomeKind;
} {
  const normalizedStatus = (claim.status ?? '').toUpperCase();
  if (normalizedStatus === 'FULFILLED') {
    return {
      label: 'Valid & Approved',
      receiptBadge: 'APPROVED BY FACULTY',
      classes:
        'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      kind: 'approved',
    };
  }
  if (normalizedStatus === 'REJECTED') {
    if (isSelfCancelledClaim(claim)) {
      return {
        label: 'Cancelled · Points refunded',
        receiptBadge: 'CANCELLED BY STUDENT',
        classes: 'border-border bg-secondary/70 text-muted-foreground',
        kind: 'self-cancelled',
      };
    }
    return {
      label: 'Declined · Points refunded',
      receiptBadge: 'DECLINED BY FACULTY',
      classes:
        'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      kind: 'declined',
    };
  }
  return {
    label: 'Valid & Pending Sign-off',
    receiptBadge: 'PENDING FACULTY SIGN-OFF',
    classes:
      'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
    kind: 'pending',
  };
}

function ReviewerFeedbackCallout({
  outcomeKind,
  reviewerNote,
}: {
  outcomeKind: ClaimOutcomeKind;
  reviewerNote: string;
}) {
  const note = reviewerNote.trim();
  if (!note) return null;

  if (outcomeKind === 'declined') {
    return (
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/[0.07] px-3.5 py-2.5 text-xs dark:bg-rose-500/10"
      >
        <AlertCircle
          size={15}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-300"
        />
        <div className="min-w-0 space-y-0.5">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-rose-700 dark:text-rose-300">
            Faculty feedback
          </span>
          <p className="leading-relaxed text-foreground">{note}</p>
        </div>
      </div>
    );
  }

  if (outcomeKind === 'approved') {
    return (
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] px-3.5 py-2.5 text-xs dark:bg-emerald-500/10"
      >
        <CheckCircle2
          size={15}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-300"
        />
        <div className="min-w-0 space-y-0.5">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-emerald-700 dark:text-emerald-300">
            Faculty note
          </span>
          <p className="leading-relaxed text-foreground">{note}</p>
        </div>
      </div>
    );
  }

  if (outcomeKind === 'self-cancelled') {
    return (
      <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
        {note}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs text-foreground">
      <span className="font-semibold">Note: </span>
      {note}
    </div>
  );
}

function getReasonChipsForPerk(perk: Perk): readonly string[] {
  if (perk.category === 'ON_DUTY') return OD_REASON_CHIPS;
  if (perk.category === 'LEAVE') return LEAVE_REASON_CHIPS;
  return GENERAL_REASON_CHIPS;
}

function perkNeedsSchedule(perk: Perk): boolean {
  return (
    perk.requiresSchedule ||
    perk.category === 'ON_DUTY' ||
    perk.category === 'LEAVE'
  );
}

function PerkCardImage({
  perk,
  canAfford,
  isAvailable,
  isTermLimitReached,
}: {
  perk: Perk;
  canAfford: boolean;
  isAvailable: boolean;
  isTermLimitReached: boolean;
}) {
  const meta = getCategoryMeta(perk.category);
  const rawSrc = perk.imageUrl?.trim() || getFallbackImageForPerk(perk);
  const src = withPerkAssetVersion(rawSrc);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imageFailed = failedSrc === src;
  const isLowStock =
    perk.quantityRemaining !== null &&
    perk.quantityRemaining > 0 &&
    perk.quantityRemaining <= 5;

  return (
    <div
      className={cn(
        'relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br',
        meta.gradient,
      )}
    >
      {!imageFailed ? (
        <img
          src={src}
          alt={perk.name}
          loading="lazy"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.12),transparent_60%)]"
        >
          <Gift size={32} className="text-[#F4EFEA]/45" />
        </div>
      )}

      {/* Directional dark scrim for AA+ contrast over cover artwork */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/82 via-[#0B0A09]/14 to-[#0B0A09]/38"
      />

      {/* Top row: Category badge + Stock badge */}
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.08em] backdrop-blur-sm',
            meta.badgeClasses,
          )}
        >
          {meta.badge}
        </span>

        {!isAvailable ? (
          <span className="rounded-full border border-house-red/45 bg-[#200E0E]/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-rose-200 backdrop-blur-sm">
            Out of stock
          </span>
        ) : perk.quantityRemaining === null ? (
          <span className="rounded-full border border-white/20 bg-[#0B0A09]/70 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#E5DFD8] backdrop-blur-sm">
            Open stock
          </span>
        ) : (
          <span
            className={cn(
              'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums backdrop-blur-sm',
              isLowStock
                ? 'border-amber-400/45 bg-[#1F170B]/85 text-amber-200'
                : 'border-white/20 bg-[#0B0A09]/70 text-[#E5DFD8]',
            )}
          >
            {perk.quantityRemaining.toLocaleString()} remaining
          </span>
        )}
      </div>

      {/* Bottom row: Cost pill */}
      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold tabular-nums backdrop-blur-sm',
            canAfford && isAvailable && !isTermLimitReached
              ? 'border-[#FF5400]/55 bg-[#0B0A09]/85 text-[#FF8A50]'
              : 'border-white/20 bg-[#0B0A09]/80 text-[#F4EFEA]',
          )}
        >
          <Award01Icon size={14} />
          {perk.cost.toLocaleString()} pts
        </span>
      </div>
    </div>
  );
}

function buildReceiptProps(snapshot: ClaimedReceiptSnapshot) {
  const categoryMeta = getCategoryMeta(snapshot.category);
  const statusMeta = getClaimOutcomeMeta(snapshot);
  const slotLabel = formatSessionSlotLabel(snapshot.sessionSlot);
  const scheduleSummary = [
    snapshot.requestedDate ? formatDisplayDate(snapshot.requestedDate) : null,
    slotLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  const rows: ThermalReceiptRow[] = [
    { label: 'Perk', value: snapshot.perkName, tone: 'default' },
    { label: 'Category', value: categoryMeta.badge, tone: 'muted' },
  ];

  if (scheduleSummary) {
    rows.push({
      label: 'Date & Session',
      value: scheduleSummary,
      tone: 'default',
    });
  }

  if (snapshot.claimNote?.trim()) {
    rows.push({
      label: 'Reason',
      value: snapshot.claimNote.trim(),
      tone: 'default',
    });
  }

  if (snapshot.reviewerName?.trim()) {
    rows.push({
      label: 'Reviewed By',
      value: snapshot.reviewerName.trim(),
      tone: 'muted',
    });
  }

  if (snapshot.reviewerNote?.trim()) {
    rows.push({
      label:
        statusMeta.kind === 'declined'
          ? 'Faculty Feedback'
          : statusMeta.kind === 'self-cancelled'
            ? 'Status Note'
            : 'Faculty Note',
      value: snapshot.reviewerNote.trim(),
      tone:
        statusMeta.kind === 'declined'
          ? 'accent'
          : statusMeta.kind === 'approved'
            ? 'ok'
            : 'muted',
    });
  }

  const summaryRows: ThermalReceiptRow[] = [
    {
      label: 'Cost',
      value: `-${snapshot.cost.toLocaleString()} pts`,
      tone: 'accent',
    },
  ];

  if (typeof snapshot.remainingBalance === 'number') {
    summaryRows.push({
      label: 'Remaining Balance',
      value: `${snapshot.remainingBalance.toLocaleString()} pts`,
      tone: 'ok',
    });
  }

  return {
    title: 'CRYPTID DEPARTMENT PASS',
    subtitle: 'SECE Cybersecurity Department',
    badgeText: statusMeta.receiptBadge,
    timestamp: snapshot.claimedAt
      ? formatDisplayDate(snapshot.claimedAt)
      : undefined,
    highlightLabel: 'PASS VERIFICATION CODE',
    highlightValue: snapshot.ticketCode,
    copyLabel: 'Copy code',
    downloadFileName: `cryptid-pass-${snapshot.ticketCode.toLowerCase()}.txt`,
    rows,
    summaryRows,
  };
}

export function Redeem() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const reducedMotion = Boolean(useReducedMotion());

  const [activeTab, setActiveTab] = useState<RedeemTab>('catalogue');
  const [selectedPerk, setSelectedPerk] = useState<Perk | null>(null);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [perkToEdit, setPerkToEdit] = useState<Perk | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [receiptModalSnapshot, setReceiptModalSnapshot] =
    useState<ClaimedReceiptSnapshot | null>(null);

  // Claim composer state
  const [status, setStatus] = useState<
    'idle' | 'confirm' | 'processing' | 'success' | 'error'
  >('idle');
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [confirmAttemptKey, setConfirmAttemptKey] = useState<number>(0);
  const [requestedDate, setRequestedDate] = useState<string>('');
  const [sessionSlot, setSessionSlot] = useState<SessionSlot>('FORENOON');
  const [claimNote, setClaimNote] = useState<string>('');
  const [claimValidationError, setClaimValidationError] = useState<string | null>(
    null,
  );
  const [claimedTicketCode, setClaimedTicketCode] = useState<string | null>(null);
  const [claimedSnapshot, setClaimedSnapshot] =
    useState<ClaimedReceiptSnapshot | null>(null);
  const [redeemErrorMsg, setRedeemErrorMsg] = useState<string | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [affordableOnly, setAffordableOnly] = useState<boolean>(false);

  // Live Pass Verifier state
  const [verifierInput, setVerifierInput] = useState<string>('');
  const [verifiedTicket, setVerifiedTicket] = useState<VerifiedTicket | null>(
    null,
  );
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  // Cancel & refund feedback banner
  const [claimsFeedback, setClaimsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const todayIso = useMemo(() => getOffsetIsoDate(0), []);
  const tomorrowIso = useMemo(() => getOffsetIsoDate(1), []);
  const nextMondayIso = useMemo(() => getNextMondayIso(), []);

  const syncUserPoints = (remainingPoints?: number) => {
    if (typeof remainingPoints === 'number') {
      queryClient.setQueryData<User | null>(['auth', 'me'], (prev) =>
        prev ? { ...prev, points: remainingPoints } : prev,
      );
    }
  };

  const invalidateBalanceQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['perks'] });
    void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
    void queryClient.invalidateQueries({ queryKey: ['ledger'] });
    void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    void queryClient.invalidateQueries({ queryKey: ['hero-hall-of-fame'] });
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/perks/${id}`),
    onSuccess: () => {
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ['perks'] });
    },
  });

  const {
    data: catalogueData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['perks'],
    queryFn: async () => {
      const res = await api.get('/perks');
      return res.data as {
        items?: Perk[];
        myRedemptions?: MyRedemption[];
      };
    },
  });

  const catalogue: Perk[] = useMemo(
    () => catalogueData?.items ?? [],
    [catalogueData?.items],
  );
  const myRedemptions: MyRedemption[] = useMemo(
    () => catalogueData?.myRedemptions ?? [],
    [catalogueData?.myRedemptions],
  );
  const pendingClaimsCount = useMemo(
    () => myRedemptions.filter((r) => r.status === 'PENDING').length,
    [myRedemptions],
  );

  const userPoints = user?.points ?? 0;
  const housePalette = getHousePalette(user?.house);
  const isStaff = hasPermission('perks:manage');

  const matchesCategory = (perk: Perk, filter: CategoryFilter): boolean => {
    if (filter === 'all') return true;
    if (filter === 'ON_DUTY') return perk.category === 'ON_DUTY';
    if (filter === 'LEAVE') return perk.category === 'LEAVE';
    return (
      perk.category === 'LAB_ACCESS' ||
      perk.category === 'CAREER' ||
      perk.category === 'GENERAL'
    );
  };

  const hasOtherPerks = useMemo(
    () =>
      catalogue.some(
        (p) =>
          p.category === 'LAB_ACCESS' ||
          p.category === 'CAREER' ||
          p.category === 'GENERAL',
      ),
    [catalogue],
  );

  const categoryFilterOptions = useMemo(
    () =>
      hasOtherPerks
        ? [
            ...BASE_CATEGORY_FILTER_OPTIONS,
            { id: 'other' as const, label: 'Other Perks' },
          ]
        : BASE_CATEGORY_FILTER_OPTIONS,
    [hasOtherPerks],
  );

  const effectiveCategoryFilter: CategoryFilter =
    categoryFilter === 'other' && !hasOtherPerks ? 'all' : categoryFilter;

  const affordableCount = useMemo(
    () =>
      catalogue.filter((p) => {
        const isAvailable =
          p.quantityRemaining === null || p.quantityRemaining > 0;
        const limitReached =
          p.claimLimit !== null && (p.claimedByMeCount ?? 0) >= p.claimLimit;
        return (
          matchesCategory(p, effectiveCategoryFilter) &&
          isAvailable &&
          !limitReached &&
          userPoints >= p.cost
        );
      }).length,
    [catalogue, effectiveCategoryFilter, userPoints],
  );

  const visibleCatalogue = useMemo(
    () =>
      catalogue.filter((p) => {
        if (!matchesCategory(p, effectiveCategoryFilter)) return false;
        if (!affordableOnly) return true;
        const isAvailable =
          p.quantityRemaining === null || p.quantityRemaining > 0;
        const limitReached =
          p.claimLimit !== null && (p.claimedByMeCount ?? 0) >= p.claimLimit;
        return isAvailable && !limitReached && userPoints >= p.cost;
      }),
    [catalogue, effectiveCategoryFilter, affordableOnly, userPoints],
  );

  const unlockStats = useMemo(() => {
    const inStockItems = catalogue.filter(
      (p) => p.quantityRemaining === null || p.quantityRemaining > 0,
    );
    if (inStockItems.length === 0) {
      return {
        unlockedCount: 0,
        totalCount: 0,
        ratioPct: 0,
        nextTarget: null as Perk | null,
      };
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
    mutationFn: async (payload: {
      id: string;
      idempotencyKey: string;
      requestedDate?: string;
      sessionSlot?: SessionSlot;
      claimNote?: string;
    }) => {
      const { id, ...body } = payload;
      const res = await api.post(`/perks/${id}/redeem`, body);
      return res.data as {
        message?: string;
        ticketCode?: string;
        remainingPoints?: number;
        redemption?: Partial<MyRedemption>;
      };
    },
    onSuccess: (data, vars) => {
      const code = data?.ticketCode || data?.redemption?.ticketCode || '';
      const computedBalance =
        typeof data?.remainingPoints === 'number'
          ? data.remainingPoints
          : selectedPerk
            ? Math.max(0, userPoints - selectedPerk.cost)
            : userPoints;

      setClaimedTicketCode(code || null);
      setRedeemErrorMsg(null);
      syncUserPoints(data?.remainingPoints);

      if (selectedPerk && code) {
        setClaimedSnapshot({
          ticketCode: code,
          perkName: selectedPerk.name,
          category: selectedPerk.category,
          cost: selectedPerk.cost,
          status: data?.redemption?.status ?? 'PENDING',
          requestedDate:
            data?.redemption?.requestedDate ?? vars.requestedDate ?? null,
          sessionSlot:
            data?.redemption?.sessionSlot ?? vars.sessionSlot ?? null,
          claimNote: data?.redemption?.claimNote ?? vars.claimNote ?? null,
          remainingBalance: computedBalance,
          claimedAt: data?.redemption?.createdAt ?? new Date().toISOString(),
        });
      }

      invalidateBalanceQueries();
      setStatus('success');
    },
    onError: (err: unknown) => {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setRedeemErrorMsg(
        maybeAxios?.response?.data?.error ||
          'Redemption failed. No points were deducted. Please try again.',
      );
      setConfirmAttemptKey((prev) => prev + 1);
      setStatus('error');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (claimId: string) => {
      const res = await api.post(`/perks/claims/${claimId}/cancel`);
      return res.data as {
        success: boolean;
        refundedPoints: number;
        remainingPoints: number;
      };
    },
    onSuccess: (data) => {
      syncUserPoints(data.remainingPoints);
      setClaimsFeedback({
        type: 'success',
        text: `Claim cancelled and ${data.refundedPoints.toLocaleString()} pts refunded. Updated balance: ${data.remainingPoints.toLocaleString()} pts.`,
      });
      invalidateBalanceQueries();
      if (verifiedTicket && verifiedTicket.status === 'PENDING') {
        void runTicketVerification(verifiedTicket.ticketCode);
      }
    },
    onError: (err: unknown) => {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setClaimsFeedback({
        type: 'error',
        text:
          maybeAxios?.response?.data?.error ||
          'Could not cancel this claim. It may already have been reviewed.',
      });
    },
  });

  const runTicketVerification = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) {
      setVerifyError('Enter a pass verification code to check its status.');
      setVerifiedTicket(null);
      return;
    }

    setVerifierInput(code);
    setIsVerifying(true);
    setVerifyError(null);
    try {
      const res = await api.get(`/perks/ticket/${encodeURIComponent(code)}`);
      const payload = res.data as {
        valid?: boolean;
        ticket?: VerifiedTicket;
      };
      if (payload?.ticket) {
        setVerifiedTicket(payload.ticket);
      } else {
        setVerifiedTicket(null);
        setVerifyError('No pass record matched that verification code.');
      }
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setVerifiedTicket(null);
      setVerifyError(
        maybeAxios?.response?.data?.error ||
          'No pass found for that verification code. Check for typos and try again.',
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleVerifierSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runTicketVerification(verifierInput);
  };

  const handleSelect = (perk: Perk) => {
    const isAvailable =
      perk.quantityRemaining === null || perk.quantityRemaining > 0;
    const isTermLimitReached =
      perk.claimLimit !== null && (perk.claimedByMeCount ?? 0) >= perk.claimLimit;
    if (!isAvailable || isTermLimitReached || userPoints < perk.cost) return;

    const scheduled = perkNeedsSchedule(perk);
    setSelectedPerk(perk);
    setClaimedTicketCode(null);
    setClaimedSnapshot(null);
    setRedeemErrorMsg(null);
    setClaimValidationError(null);
    setRequestedDate(scheduled ? tomorrowIso : '');
    setSessionSlot(isFullDayPerk(perk.name) ? 'FULL_DAY' : 'FORENOON');
    setClaimNote('');
    setConfirmAttemptKey((prev) => prev + 1);
    setStatus('confirm');
    setIdempotencyKey(crypto.randomUUID());
  };

  const scheduleRequired = selectedPerk ? perkNeedsSchedule(selectedPerk) : false;

  const isScheduleValid = useMemo(() => {
    if (!scheduleRequired) return true;
    if (!requestedDate || requestedDate < todayIso) return false;
    if (claimNote.trim().length < 3) return false;
    return true;
  }, [scheduleRequired, requestedDate, todayIso, claimNote]);

  const handleConfirm = () => {
    if (!selectedPerk) return;

    if (scheduleRequired) {
      if (!requestedDate) {
        setClaimValidationError('Pick a date for your pass.');
        setConfirmAttemptKey((prev) => prev + 1);
        return;
      }
      if (requestedDate < todayIso) {
        setClaimValidationError('Choose today or a future date.');
        setConfirmAttemptKey((prev) => prev + 1);
        return;
      }
      if (claimNote.trim().length < 3) {
        setClaimValidationError('Add a short reason (at least 3 characters) for faculty review.');
        setConfirmAttemptKey((prev) => prev + 1);
        return;
      }
    }

    setClaimValidationError(null);
    setStatus('processing');
    redeemMutation.mutate({
      id: selectedPerk.id,
      idempotencyKey,
      ...(scheduleRequired
        ? {
            requestedDate,
            sessionSlot,
            claimNote: claimNote.trim(),
          }
        : claimNote.trim()
          ? { claimNote: claimNote.trim() }
          : {}),
    });
  };

  const handleReset = () => {
    setStatus('idle');
    setSelectedPerk(null);
    setClaimedTicketCode(null);
    setClaimedSnapshot(null);
    setRedeemErrorMsg(null);
    setClaimValidationError(null);
  };

  const handleViewInClaims = () => {
    handleReset();
    setActiveTab('claims');
  };

  const getEligibleRebookPerk = (claim: MyRedemption): Perk | null => {
    const targetId = claim.perkItemId || claim.perkItem?.id;
    if (!targetId) return null;
    const perk = catalogue.find((item) => item.id === targetId);
    if (!perk || !perk.isActive) return null;
    const inStock =
      perk.quantityRemaining === null || perk.quantityRemaining > 0;
    const underCap =
      perk.claimLimit === null ||
      (perk.claimedByMeCount ?? 0) < perk.claimLimit;
    if (!inStock || !underCap || userPoints < perk.cost) return null;
    return perk;
  };

  const handleRebook = (claim: MyRedemption) => {
    const perk = getEligibleRebookPerk(claim);
    if (!perk) return;

    const scheduled = perkNeedsSchedule(perk);
    const nudgedDate =
      claim.requestedDate === tomorrowIso ? getOffsetIsoDate(2) : tomorrowIso;
    setSelectedPerk(perk);
    setClaimedTicketCode(null);
    setClaimedSnapshot(null);
    setRedeemErrorMsg(null);
    setClaimValidationError(null);
    setRequestedDate(scheduled ? nudgedDate : '');
    setSessionSlot(
      isValidSessionSlot(claim.sessionSlot)
        ? claim.sessionSlot
        : isFullDayPerk(perk.name)
          ? 'FULL_DAY'
          : 'FORENOON',
    );
    setClaimNote(claim.claimNote ?? '');
    setConfirmAttemptKey((prev) => prev + 1);
    setStatus('confirm');
    setIdempotencyKey(crypto.randomUUID());
  };

  const isOpen = status !== 'idle';
  const verifiedStatusMeta = verifiedTicket
    ? getClaimOutcomeMeta(verifiedTicket)
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-7 font-sans">
      {/* Architectural Obsidian Header */}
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
              SECE Cybersecurity &middot; Perks &amp; Passes
            </span>

            {isStaff ? (
              <button
                type="button"
                onClick={() => {
                  setPerkToEdit(null);
                  setIsManageModalOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F4EFEA] px-4 py-2 font-sans text-xs font-semibold text-[#100F0E] transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
              >
                <Plus size={14} strokeWidth={2.5} />
                <span>Add perk</span>
              </button>
            ) : null}
          </div>

          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-3">
              <h1 className="font-display-condensed text-4xl font-bold leading-[1.0] tracking-[-0.024em] text-[#F4EFEA] sm:text-5xl">
                Department <span className="italic text-[#F4EFEA]/85">perks</span>.
              </h1>
              <p className="max-w-[58ch] text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
                Spend term points on half-day and full-day On-Duty (OD) passes and free leave. Every claim gets a verifiable pass code.
              </p>
            </div>

            <div className="shrink-0 border-t border-white/12 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8 lg:text-right">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B5AEA7]">
                Available balance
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
                  {housePalette.name}
                  {!isLoading && !isError && catalogue.length > 0
                    ? ` · ${unlockStats.unlockedCount}/${unlockStats.totalCount} available`
                    : ''}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Top Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedToggleButton
            aria-label="Redemption view"
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as RedeemTab)}
            options={[
              {
                value: 'catalogue',
                label: 'Perks Catalogue',
                count: catalogue.length,
              },
              {
                value: 'claims',
                label: 'My Passes & Claims',
                count: myRedemptions.length,
                accentColor: pendingClaimsCount > 0 ? '#FF5400' : undefined,
              },
            ]}
          />
          {pendingClaimsCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-amber/35 bg-accent-amber/10 px-3 py-1 font-mono text-[11px] font-semibold text-accent-amber tabular-nums">
              <Clock size={12} aria-hidden="true" />
              {pendingClaimsCount} pending
            </span>
          ) : null}
        </div>

        <div className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-secondary/60 px-3.5 py-1.5 font-mono text-xs tabular-nums">
          <span className="text-muted-foreground">Balance:</span>
          <strong className="font-bold text-foreground">
            {userPoints.toLocaleString()} pts
          </strong>
        </div>
      </div>

      {activeTab === 'catalogue' ? (
        <>
          {/* Endowed Progress Summary Strip */}
          {!isLoading && !isError && catalogue.length > 0 ? (
            <section aria-label="Available perks progress">
              <ProgressRingCard
                compact
                title="Perks available"
                subtitle={
                  unlockStats.nextTarget
                    ? `Need ${Math.max(0, unlockStats.nextTarget.cost - userPoints).toLocaleString()} more pts for "${unlockStats.nextTarget.name}"`
                    : unlockStats.totalCount > 0
                      ? 'You have enough points for every active perk.'
                      : 'All published perks are currently out of stock.'
                }
                progress={unlockStats.ratioPct}
                valueText={`${unlockStats.unlockedCount}/${unlockStats.totalCount}`}
                progressLabel="Available"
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
                              (userPoints /
                                Math.max(1, unlockStats.nextTarget.cost)) *
                                100,
                            ),
                          ),
                          displayValue: `${Math.min(
                            100,
                            Math.round(
                              (userPoints /
                                Math.max(1, unlockStats.nextTarget.cost)) *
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
          ) : null}

          {/* Sticky Filter & Balance Context Bar */}
          {!isLoading && !isError && catalogue.length > 0 ? (
            <div className="sticky top-[4.5rem] z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/90 bg-card/95 px-4 py-2.5 backdrop-blur-md shadow-[0_6px_20px_-14px_rgba(0,0,0,0.2)]">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter perks by category"
              >
                {categoryFilterOptions.map((option) => {
                  const isActive = effectiveCategoryFilter === option.id;
                  const count = catalogue.filter((p) =>
                    matchesCategory(p, option.id),
                  ).length;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setCategoryFilter(option.id)}
                      className={cn(
                        'relative inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 tabular-nums',
                        isActive
                          ? 'text-white dark:text-[#100F0E]'
                          : 'text-muted-foreground hover-fine:hover:text-foreground',
                      )}
                    >
                      {isActive ? (
                        reducedMotion ? (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-full bg-[#0A0A0A] dark:bg-[#F4EFEA]"
                          />
                        ) : (
                          <motion.span
                            layoutId="perk-cat-pill"
                            aria-hidden="true"
                            transition={SNAPPY_SPRING}
                            className="pointer-events-none absolute inset-0 rounded-full bg-[#0A0A0A] dark:bg-[#F4EFEA]"
                          />
                        )
                      ) : (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full border border-border bg-secondary/45"
                        />
                      )}
                      <span className="relative z-10">{option.label}</span>
                      <span className="relative z-10 opacity-75">({count})</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={affordableOnly}
                  onClick={() => setAffordableOnly((prev) => !prev)}
                  className={cn(
                    'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 tabular-nums',
                    affordableOnly
                      ? 'bg-[#FF5400] text-white'
                      : 'border border-border bg-secondary/55 text-muted-foreground hover-fine:hover:text-foreground',
                  )}
                >
                  <span>Affordable now</span>
                  <span className="opacity-85">({affordableCount})</span>
                </button>

                <div className="hidden sm:inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-3 py-1.5 font-mono text-xs tabular-nums">
                  <strong className="font-bold text-foreground">
                    {userPoints.toLocaleString()}
                  </strong>
                  <span className="text-muted-foreground">pts</span>
                </div>
              </div>
            </div>
          ) : null}

          {deleteMutation.isError ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-house-red/30 bg-house-red/10 px-4 py-3 text-xs font-medium text-house-red"
            >
              <span className="flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>Could not delete that perk. Please try again.</span>
              </span>
              <button
                type="button"
                onClick={() => deleteMutation.reset()}
                className="min-h-8 cursor-pointer rounded-full border border-house-red/30 px-3 font-semibold hover-fine:hover:bg-house-red/15"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {/* Catalogue Grid */}
          {isLoading ? (
            <div className="flex justify-center py-16">
              <CryptidCipherLoader
                label="Department perks"
                phrases={['Loading perks...', 'Checking balance...']}
              />
            </div>
          ) : isError ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center rounded-2xl border border-house-red/30 bg-card py-14 px-6 text-center"
            >
              <span className="mb-3 inline-flex size-12 items-center justify-center rounded-xl border border-house-red/30 bg-house-red/10 text-house-red">
                <AlertCircle size={22} />
              </span>
              <h2 className="font-display-condensed text-2xl font-bold text-foreground">
                Could not load perks.
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                The perks catalogue did not respond. Check your connection and try again.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-5 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
              >
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
            </div>
          ) : catalogue.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-16 px-6 text-center">
              <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]">
                <Gift size={22} />
              </span>
              <h2 className="font-display-condensed text-3xl font-bold text-foreground">
                No perks published yet.
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                {isStaff
                  ? "Publish this term's passes so students can redeem points for On-Duty (OD) or free leave."
                  : "Check back after faculty publish this term's catalogue. Meanwhile, earn points on the board or review your balance."}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {isStaff ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPerkToEdit(null);
                      setIsManageModalOpen(true);
                    }}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[#FF5400] px-5 py-2.5 text-xs font-semibold text-white transition-opacity duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
                  >
                    <Plus size={14} strokeWidth={2.5} />
                    <span>Add your first perk</span>
                  </button>
                ) : (
                  <>
                    <Link
                      to="/opportunities"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                    >
                      <span>Browse opportunities</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                    <Link
                      to="/profile"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-5 py-2.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary/70 motion-reduce:transition-none"
                    >
                      <span>View your points</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          ) : visibleCatalogue.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-14 px-6 text-center">
              <p className="text-sm font-medium text-foreground">
                No perks match your current filters.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Clear the category or balance filter to browse the full catalogue.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setAffordableOnly(false);
                }}
                className="mt-5 inline-flex min-h-9 cursor-pointer items-center rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover-fine:hover:bg-secondary/70"
              >
                Show all perks
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              <AnimatePresence initial={false} mode="popLayout">
                {visibleCatalogue.map((perk) => {
                  const isAvailable =
                    perk.quantityRemaining === null || perk.quantityRemaining > 0;
                  const claimedCount = perk.claimedByMeCount ?? 0;
                  const isTermLimitReached =
                    perk.claimLimit !== null && claimedCount >= perk.claimLimit;
                  const canAfford = userPoints >= perk.cost;
                  const disabled =
                    !isAvailable || isTermLimitReached || !canAfford;
                  const unlockPct =
                    perk.cost <= 0
                      ? 100
                      : Math.min(100, Math.round((userPoints / perk.cost) * 100));
                  const pointsNeeded = Math.max(0, perk.cost - userPoints);
                  const categoryMeta = getCategoryMeta(perk.category);
                  const isConfirmingDelete = confirmDeleteId === perk.id;

                  return (
                    <motion.article
                      key={perk.id}
                      layout="position"
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.98 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.96 }
                      }
                      transition={
                        reducedMotion
                          ? { duration: 0.12 }
                          : {
                              layout: SNAPPY_SPRING,
                              opacity: { duration: 0.18 },
                              scale: { duration: 0.18 },
                            }
                      }
                      className={cn(
                        'group flex flex-col justify-between overflow-hidden rounded-2xl border bg-card text-card-foreground transition-[border-color,box-shadow] duration-150 motion-reduce:transition-none',
                        !disabled
                          ? 'border-border hover-fine:hover:border-[#FF5400]/50 shadow-[0_1px_3px_rgba(13,13,13,0.04)]'
                          : 'border-border bg-card',
                      )}
                    >
                      <div>
                        <PerkCardImage
                          perk={perk}
                          canAfford={canAfford}
                          isAvailable={isAvailable}
                          isTermLimitReached={isTermLimitReached}
                        />

                        <div className="p-5 pb-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                              {perk.name}
                            </h2>
                            {isStaff && perk.isActive === false ? (
                              <span className="rounded-full border border-accent-amber/35 bg-accent-amber/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-amber">
                                Paused
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            {perk.description}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {perkNeedsSchedule(perk) ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/55 px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                                <Calendar size={11} aria-hidden="true" />
                                Date &amp; slot required
                              </span>
                            ) : null}
                            {perk.claimLimit !== null ? (
                              <span
                                className={cn(
                                  'inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
                                  isTermLimitReached
                                    ? 'border-house-red/30 bg-house-red/10 text-house-red'
                                    : 'border-border bg-secondary/55 text-muted-foreground',
                                )}
                              >
                                Claimed {claimedCount}/{perk.claimLimit} this term
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 p-5 pt-4 border-t border-border space-y-3.5">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                            <span className="text-muted-foreground">
                              {!isAvailable ? (
                                'Out of stock'
                              ) : isTermLimitReached ? (
                                <span className="font-semibold text-house-red">
                                  Term limit reached
                                </span>
                              ) : canAfford ? (
                                <span className="font-semibold text-house-green">
                                  {userPoints.toLocaleString()} /{' '}
                                  {perk.cost.toLocaleString()} pts · Ready
                                </span>
                              ) : (
                                <span>
                                  <strong className="text-foreground">
                                    {userPoints.toLocaleString()}
                                  </strong>{' '}
                                  / {perk.cost.toLocaleString()} pts ·{' '}
                                  <span className="font-semibold text-[#C2410C] dark:text-[#FF7A38]">
                                    Need {pointsNeeded.toLocaleString()} more pts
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
                                'h-full w-full origin-left rounded-full transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
                                !isAvailable || isTermLimitReached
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
                              holdingLabel="Keep holding..."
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
                                'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-[transform,background-color,color,opacity] duration-150 active:scale-[0.97] motion-reduce:transition-none',
                                !disabled
                                  ? 'cursor-pointer bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] hover-fine:hover:opacity-90'
                                  : 'cursor-not-allowed border border-border bg-secondary/65 text-muted-foreground',
                              )}
                            >
                              {!isAvailable ? (
                                <span>Out of stock</span>
                              ) : isTermLimitReached ? (
                                <>
                                  <Lock size={14} />
                                  <span>Term limit reached</span>
                                </>
                              ) : canAfford ? (
                                <>
                                  <Gift size={15} />
                                  <span>{categoryMeta.cta}</span>
                                </>
                              ) : (
                                <>
                                  <Lock size={14} />
                                  <span className="tabular-nums">
                                    Need {pointsNeeded.toLocaleString()} more pts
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
                                  className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground motion-reduce:transition-none"
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(perk.id)}
                                  aria-label={`Delete ${perk.name}`}
                                  className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-150 hover-fine:hover:border-house-red/35 hover-fine:hover:bg-house-red/10 hover-fine:hover:text-house-red motion-reduce:transition-none"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </>
      ) : (
        /* My Passes & Claims Tab */
        <div className="space-y-6">
          {/* Interactive Live Pass Verifier */}
          <section
            aria-label="Live pass verifier"
            className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5400]">
                  <ShieldCheck size={13} aria-hidden="true" />
                  Live pass verifier
                </span>
                <h2 className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                  Check a pass verification code.
                </h2>
                <p className="text-xs text-muted-foreground">
                  Paste any Cryptid pass code to check live faculty approval status, scheduled session, and notes.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleVerifierSubmit}
              className="flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={verifierInput}
                  onChange={(e) => setVerifierInput(e.target.value)}
                  placeholder="Paste pass verification code"
                  aria-label="Pass verification code"
                  className="h-10 pl-9 font-mono text-xs"
                />
              </div>
              <Button
                type="submit"
                disabled={isVerifying}
                className="h-10 shrink-0 rounded-full bg-[#0A0A0A] px-5 text-xs font-semibold text-white hover-fine:hover:opacity-90 dark:bg-[#F4EFEA] dark:text-[#100F0E]"
              >
                {isVerifying ? 'Checking...' : 'Verify'}
              </Button>
            </form>

            <AnimatePresence mode="wait">
              {verifyError ? (
                <motion.div
                  key="verify-error"
                  initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-house-red/30 bg-house-red/10 p-3.5 text-xs text-house-red"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{verifyError}</span>
                </motion.div>
              ) : verifiedTicket && verifiedStatusMeta ? (
                <motion.div
                  key={verifiedTicket.ticketCode}
                  initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-xl border border-border bg-secondary/35 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold',
                          verifiedStatusMeta.classes,
                        )}
                      >
                        <ShieldCheck size={12} aria-hidden="true" />
                        {verifiedStatusMeta.label}
                      </span>
                      <code className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-bold text-foreground tabular-nums">
                        {verifiedTicket.ticketCode}
                      </code>
                    </div>
                    <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                      {verifiedTicket.cost.toLocaleString()} pts
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="block font-mono text-[10px] uppercase text-muted-foreground">
                        Student
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
                        <span>
                          {verifiedTicket.studentName}
                          {verifiedTicket.studentHouse
                            ? ` (${verifiedTicket.studentHouse})`
                            : ''}
                        </span>
                        {verifiedTicket.studentRollNo ? (
                          <code className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                            {verifiedTicket.studentRollNo}
                          </code>
                        ) : null}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] uppercase text-muted-foreground">
                        Perk
                      </span>
                      <span className="font-semibold text-foreground">
                        {verifiedTicket.perk}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] uppercase text-muted-foreground">
                        Schedule
                      </span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {verifiedTicket.requestedDate
                          ? [
                              formatDisplayDate(verifiedTicket.requestedDate),
                              formatSessionSlotLabel(verifiedTicket.sessionSlot),
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          : 'Flexible / unscheduled'}
                      </span>
                    </div>
                  </div>

                  {verifiedTicket.claimNote ? (
                    <div className="text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">Reason: </span>
                      {verifiedTicket.claimNote}
                    </div>
                  ) : null}

                  {verifiedTicket.reviewerNote ? (
                    <ReviewerFeedbackCallout
                      outcomeKind={verifiedStatusMeta.kind}
                      reviewerNote={verifiedTicket.reviewerNote}
                    />
                  ) : null}

                  {verifiedTicket.reviewerName ? (
                    <div className="font-mono text-[10px] text-muted-foreground">
                      Reviewed by{' '}
                      <span className="font-semibold text-foreground">
                        {verifiedTicket.reviewerName}
                      </span>
                    </div>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </section>

          {claimsFeedback ? (
            <div
              role="status"
              className={cn(
                'flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium',
                claimsFeedback.type === 'success'
                  ? 'border-house-green/30 bg-house-green/10 text-house-green'
                  : 'border-house-red/30 bg-house-red/10 text-house-red',
              )}
            >
              <span>{claimsFeedback.text}</span>
              <button
                type="button"
                onClick={() => setClaimsFeedback(null)}
                className="cursor-pointer rounded-full border border-current/30 px-2.5 py-0.5 text-[11px] font-semibold"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {myRedemptions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-14 px-6 text-center">
              <span className="mb-3 inline-flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]">
                <Receipt size={22} />
              </span>
              <h2 className="font-display-condensed text-2xl font-bold text-foreground">
                No passes claimed yet.
              </h2>
              <p className="mt-1.5 max-w-md text-xs text-muted-foreground">
                Claim an on-duty pass, leave request, or lab perk from the catalogue to generate your verifiable receipt.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('catalogue')}
                className="mt-5 inline-flex min-h-9 cursor-pointer items-center rounded-full bg-[#FF5400] px-4 py-2 text-xs font-semibold text-white hover-fine:hover:bg-[#E04800]"
              >
                Browse perks catalogue
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <AnimatePresence initial={false} mode="popLayout">
                {myRedemptions.map((claim) => {
                  const categoryMeta = getCategoryMeta(claim.perkItem?.category);
                  const statusMeta = getClaimOutcomeMeta(claim);
                  const slotLabel = formatSessionSlotLabel(claim.sessionSlot);
                  const rebookPerk =
                    claim.status === 'REJECTED'
                      ? getEligibleRebookPerk(claim)
                      : null;
                  const isCancelling =
                    cancelMutation.isPending &&
                    cancelMutation.variables === claim.id;

                  return (
                    <motion.article
                      key={claim.id}
                      layout="position"
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.97 }
                      }
                      transition={
                        reducedMotion
                          ? { duration: 0.12 }
                          : {
                              layout: SNAPPY_SPRING,
                              opacity: { duration: 0.18 },
                              y: { duration: 0.18 },
                            }
                      }
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold',
                              statusMeta.classes,
                            )}
                          >
                            {statusMeta.label}
                          </span>
                          <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                            {claim.perkItem?.cost?.toLocaleString() ?? 0} pts
                          </span>
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                              {claim.perkItem?.name ?? 'Department Perk'}
                            </h3>
                            <span className="rounded-full border border-border bg-secondary/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                              {categoryMeta.badge}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <code className="rounded-md border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[11px] font-bold text-foreground tabular-nums select-all">
                              {claim.ticketCode}
                            </code>
                            <CopyButton
                              value={claim.ticketCode}
                              size="sm"
                              variant="ghost"
                              label="Copy"
                              copiedLabel="Copied"
                            />
                          </div>
                        </div>

                        {claim.requestedDate || slotLabel ? (
                          <div className="flex items-center gap-2 font-mono text-xs text-foreground tabular-nums">
                            <Calendar
                              size={13}
                              className="shrink-0 text-[#FF5400]"
                              aria-hidden="true"
                            />
                            <span>
                              {[
                                claim.requestedDate
                                  ? formatDisplayDate(claim.requestedDate)
                                  : null,
                                slotLabel,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                        ) : null}

                        {claim.claimNote ? (
                          <div className="flex items-start gap-2 text-xs text-muted-foreground">
                            <FileText
                              size={13}
                              className="mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{claim.claimNote}</span>
                          </div>
                        ) : null}

                        {claim.reviewerNote ? (
                          <ReviewerFeedbackCallout
                            outcomeKind={statusMeta.kind}
                            reviewerNote={claim.reviewerNote}
                          />
                        ) : null}

                        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-muted-foreground tabular-nums">
                          <span>Claimed {formatDisplayDate(claim.createdAt)}</span>
                          {claim.fulfilledAt ? (
                            <span>
                              Updated {formatDisplayDate(claim.fulfilledAt)}
                            </span>
                          ) : null}
                          {claim.reviewerName ? (
                            <span>
                              Reviewed by{' '}
                              <span className="font-semibold text-foreground">
                                {claim.reviewerName}
                              </span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            setReceiptModalSnapshot({
                              ticketCode: claim.ticketCode,
                              perkName: claim.perkItem?.name ?? 'Department Perk',
                              category: claim.perkItem?.category ?? 'GENERAL',
                              cost: claim.perkItem?.cost ?? 0,
                              status: claim.status,
                              requestedDate: claim.requestedDate,
                              sessionSlot: claim.sessionSlot,
                              claimNote: claim.claimNote,
                              reviewerNote: claim.reviewerNote,
                              reviewedBy: claim.reviewedBy,
                              reviewerName: claim.reviewerName,
                              claimedAt: claim.createdAt,
                            })
                          }
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary/70 motion-reduce:transition-none"
                        >
                          <Receipt size={13} aria-hidden="true" />
                          <span>View pass receipt</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            void runTicketVerification(claim.ticketCode);
                            window.scrollTo({
                              top: 0,
                              behavior: reducedMotion ? 'auto' : 'smooth',
                            });
                          }}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary/70 motion-reduce:transition-none"
                        >
                          <ShieldCheck size={13} aria-hidden="true" />
                          <span>Verify</span>
                        </button>

                        {rebookPerk ? (
                          <button
                            type="button"
                            onClick={() => handleRebook(claim)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 text-xs font-semibold text-white transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.97] motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                          >
                            {perkNeedsSchedule(rebookPerk) ? (
                              <>
                                <Calendar size={13} aria-hidden="true" />
                                <span>Rebook another slot</span>
                              </>
                            ) : (
                              <>
                                <RefreshCw size={13} aria-hidden="true" />
                                <span>Claim again</span>
                              </>
                            )}
                          </button>
                        ) : null}

                        {claim.status === 'PENDING' ? (
                          <button
                            type="button"
                            disabled={isCancelling}
                            onClick={() => cancelMutation.mutate(claim.id)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-house-red/35 bg-house-red/10 px-3.5 text-xs font-semibold text-house-red transition-colors duration-150 hover-fine:hover:bg-house-red/15 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                          >
                            <Undo2 size={13} aria-hidden="true" />
                            <span>
                              {isCancelling
                                ? 'Refunding...'
                                : 'Cancel & refund'}
                            </span>
                          </button>
                        ) : null}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {/* Claim Composer & Thermal Receipt Dialog */}
      <Dialog
        open={isOpen}
        onOpenChange={(open: boolean) => {
          if (!open && status !== 'processing') handleReset();
        }}
      >
        <DialogContent
          showCloseButton={status !== 'processing'}
          className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card text-card-foreground border-border"
        >
          {status === 'confirm' && selectedPerk ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                  Confirm <span className="italic text-[#FF5400]">claim</span>.
                </DialogTitle>
                <DialogDescription className="pt-1 text-sm text-muted-foreground">
                  Spend{' '}
                  <strong className="font-mono font-semibold text-[#C2410C] dark:text-[#FF7A38] tabular-nums">
                    {selectedPerk.cost.toLocaleString()} pts
                  </strong>{' '}
                  on <strong className="text-foreground">{selectedPerk.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              {/* Schedule & Reason Composer */}
              {scheduleRequired ? (
                <div className="space-y-4 rounded-xl border border-border bg-secondary/25 p-4">
                  <div className="space-y-2">
                    <Label htmlFor="claim-date" className="text-xs font-semibold">
                      Requested Date <span className="text-[#FF5400]">*</span>
                    </Label>
                    <Input
                      id="claim-date"
                      type="date"
                      min={todayIso}
                      value={requestedDate}
                      onChange={(e) => {
                        setRequestedDate(e.target.value);
                        if (claimValidationError) setClaimValidationError(null);
                      }}
                      className="font-mono text-xs tabular-nums"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Today', value: todayIso },
                        { label: 'Tomorrow', value: tomorrowIso },
                        { label: 'Next Monday', value: nextMondayIso },
                      ].map((chip) => {
                        const active = requestedDate === chip.value;
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              setRequestedDate(chip.value);
                              if (claimValidationError) setClaimValidationError(null);
                            }}
                            className={cn(
                              'inline-flex min-h-8 cursor-pointer items-center rounded-full border px-3 font-mono text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none',
                              active
                                ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                                : 'border-border bg-card text-muted-foreground hover-fine:hover:text-foreground',
                            )}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Session Slot</Label>
                    <div
                      role="radiogroup"
                      aria-label="Session slot"
                      className="grid grid-cols-3 gap-2"
                    >
                      {SESSION_SLOT_OPTIONS.map((slot) => {
                        const active = sessionSlot === slot.value;
                        return (
                          <button
                            key={slot.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setSessionSlot(slot.value)}
                            className={cn(
                              'inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border px-2 font-mono text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none',
                              active
                                ? 'border-[#FF5400] bg-[#FF5400] text-white'
                                : 'border-border bg-card text-muted-foreground hover-fine:hover:text-foreground',
                            )}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="claim-reason" className="text-xs font-semibold">
                        Reason <span className="text-[#FF5400]">*</span>
                      </Label>
                      <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {claimNote.length}/280
                      </span>
                    </div>
                    <Textarea
                      id="claim-reason"
                      rows={2}
                      maxLength={280}
                      placeholder="Brief note for faculty sign-off..."
                      value={claimNote}
                      onChange={(e) => {
                        setClaimNote(e.target.value);
                        if (claimValidationError) setClaimValidationError(null);
                      }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {getReasonChipsForPerk(selectedPerk).map((chip) => {
                        const active = claimNote.trim() === chip;
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => {
                              setClaimNote(chip);
                              if (claimValidationError) setClaimValidationError(null);
                            }}
                            className={cn(
                              'inline-flex min-h-8 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-medium transition-colors duration-150 motion-reduce:transition-none',
                              active
                                ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                                : 'border-border bg-card text-muted-foreground hover-fine:hover:text-foreground',
                            )}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {claimValidationError ? (
                    <p
                      role="alert"
                      className="flex items-center gap-1.5 text-xs font-medium text-house-red"
                    >
                      <AlertCircle size={13} className="shrink-0" />
                      <span>{claimValidationError}</span>
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Live Balance Impact Strip */}
              <div className="space-y-2 rounded-xl border border-border bg-secondary/45 p-3.5">
                <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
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
                <p className="border-t border-border/70 pt-2 text-[11px] text-muted-foreground">
                  Spending points here does not reduce your House Cup score.
                </p>
              </div>

              {scheduleRequired && !isScheduleValid ? (
                <p className="text-[11px] font-medium text-muted-foreground">
                  {!requestedDate || requestedDate < todayIso
                    ? 'Select today or a future date to enable claiming.'
                    : 'Pick a quick reason chip or type a short reason (at least 3 characters) to enable claiming.'}
                </p>
              ) : null}

              <DialogFooter className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="outline"
                  onClick={handleReset}
                  className="sm:w-28"
                >
                  Cancel
                </Button>
                <HoldToConfirmButton
                  key={confirmAttemptKey}
                  variant="vermilion"
                  holdDurationMs={900}
                  resetAfterConfirmMs={null}
                  label="Hold to confirm claim"
                  holdingLabel="Keep holding..."
                  confirmedLabel="Claiming..."
                  disabled={!isScheduleValid}
                  onConfirm={handleConfirm}
                  className="h-10 flex-1 text-xs"
                />
              </DialogFooter>
            </>
          ) : null}

          {status === 'processing' ? (
            <div className="flex flex-col items-center justify-center py-8 gap-4 text-center">
              <CryptidCipherLoader
                size="sm"
                label="Issuing pass"
                phrases={['Reserving points...', 'Generating pass code...']}
              />
              <div className="space-y-1">
                <DialogTitle className="font-display-condensed text-2xl font-bold text-foreground">
                  Issuing your <span className="italic text-[#FF5400]">pass</span>...
                </DialogTitle>
                <div className="font-mono text-[11px] text-muted-foreground">
                  Please wait while we log your claim.
                </div>
              </div>
            </div>
          ) : null}

          {status === 'success' && selectedPerk ? (
            <div className="flex flex-col items-center gap-4 py-2">
              <DialogTitle className="sr-only">
                Pass claim confirmed
              </DialogTitle>
              <DialogDescription className="sr-only">
                Your pass verification code is {claimedTicketCode ?? ''}.
              </DialogDescription>
              {claimedSnapshot ? (
                <ThermalReceipt {...buildReceiptProps(claimedSnapshot)} />
              ) : null}
              <div className="flex w-full max-w-sm flex-col gap-2 sm:flex-row">
                <Button
                  variant="outline"
                  onClick={handleViewInClaims}
                  className="min-h-10 flex-1"
                >
                  View my passes
                </Button>
                <Button
                  onClick={handleReset}
                  className="min-h-10 flex-1 bg-[#0A0A0A] text-white hover-fine:hover:opacity-90 dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : null}

          {status === 'error' ? (
            <div className="flex flex-col items-center text-center py-6 gap-4">
              <div className="flex size-14 items-center justify-center rounded-full border border-house-red/30 bg-house-red/12 text-house-red">
                <XCircle className="size-8" />
              </div>
              <div className="space-y-1.5">
                <DialogTitle className="font-display-condensed text-2xl font-bold text-foreground">
                  Claim <span className="italic text-house-red">failed</span>.
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  {redeemErrorMsg ||
                    'Redemption failed. No points were deducted. Please try again.'}
                </DialogDescription>
              </div>
              <div className="flex gap-2.5 w-full mt-2">
                <Button variant="outline" onClick={handleReset} className="flex-1">
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleConfirm}
                  className="flex-1"
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Saved Pass Receipt Dialog (from My Passes & Claims) */}
      <Dialog
        open={receiptModalSnapshot !== null}
        onOpenChange={(open) => {
          if (!open) setReceiptModalSnapshot(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card text-card-foreground border-border">
          <DialogTitle className="sr-only">Pass receipt</DialogTitle>
          <DialogDescription className="sr-only">
            Printable and downloadable department pass receipt.
          </DialogDescription>
          {receiptModalSnapshot ? (
            <div className="flex flex-col items-center gap-4 py-2">
              <ThermalReceipt {...buildReceiptProps(receiptModalSnapshot)} />
              <Button
                onClick={() => setReceiptModalSnapshot(null)}
                className="min-h-10 w-full max-w-sm bg-[#0A0A0A] text-white hover-fine:hover:opacity-90 dark:bg-[#F4EFEA] dark:text-[#100F0E]"
              >
                Close receipt
              </Button>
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
