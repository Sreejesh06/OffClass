import { useState, useMemo, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  SiGithub,
  SiCodeforces,
  SiHackthebox,
  SiTryhackme,
  SiLeetcode,
  SiGeeksforgeeks,
} from 'react-icons/si';
import {
  CopyButton,
  CryptidCipherLoader,
  CryptidStrobeSpinner,
  ProgressRingCard,
  SegmentedToggleButton,
} from '@/components/opensourceui';
import { resolveHousePalette } from '@/lib/houses';
import {
  Award01Icon,
  CodeIcon,
  FileCheckIcon,
  IdVerifiedIcon,
  Layers01Icon,
  Settings01Icon,
  ShieldCheckIcon,
  TrophyIcon,
} from '@/components/icons/huge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '@/lib/cn';
import { IntegrationsModal } from '../components/IntegrationsModal';
import { TransactionHistory } from '../components/TransactionHistory';
import { HouseTransferModal } from '../components/HouseTransferModal';
import { AchievementModal } from '../components/AchievementModal';
import { AvatarModal } from '../components/AvatarModal';
import { ProfileEditorModal } from '../components/ProfileEditorModal';
import { CertificateUploadModal } from '../components/CertificateUploadModal';
import { BadgeWallet } from '../components/BadgeWallet';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProfileData {
  id: string;
  name: string;
  house: 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';
  points: number;
  avatar: string | null;
  bio: string | null;
  workDomain: string | null;
  walletAddress: string | null;
  skills: string[];
  workExperiences: {
    id: string;
    company: string;
    role: string;
    duration: string;
    description: string;
    isCurrent: boolean;
  }[];
  memberSince: string;
  rankOverall: number;
  rankInHouse: number | null;
  profileLinks: { provider: string; externalHandle: string; verified: boolean }[];
  syncs: {
    provider: string;
    parsedStats: Record<string, unknown>;
    lastSyncedAt: string;
    status: string;
  }[];
  certificates: {
    id: string;
    name: string;
    createdAt: string;
    mimeType: string;
    blockchainTxHash: string | null;
    isAnchored: boolean;
  }[];
  recentTransactions: { id?: string; delta: number; reason: string; createdAt: string }[];
  badges: { id: string; name: string; description: string; imageUrl: string | null }[];
  achievements: {
    id: string;
    title: string;
    category: string;
    position: string;
    date: string;
    prize: string | null;
    blockchainTxHash: string | null;
    isAnchored: boolean;
    images?: string[];
  }[];
  heatmap: {
    date: string;
    points: number;
    summary?: string;
    details?: Record<string, number>;
  }[];
  activePlatforms: string[];
}

// ─── Platform Metadata ────────────────────────────────────────────────────────

const PROVIDER_NAMES: Record<string, string> = {
  GITHUB: 'GitHub',
  CODEFORCES: 'Codeforces',
  LEETCODE: 'LeetCode',
  GFG: 'GeeksforGeeks',
  HTB: 'HackTheBox',
  THM: 'TryHackMe',
};

const PROVIDER_ICONS: Record<string, ReactNode> = {
  GITHUB: <SiGithub size={16} />,
  CODEFORCES: <SiCodeforces size={16} />,
  LEETCODE: <SiLeetcode size={16} />,
  GFG: <SiGeeksforgeeks size={16} />,
  HTB: <SiHackthebox size={16} />,
  THM: <SiTryhackme size={16} />,
};

const PROVIDER_URLS: Record<string, (h: string) => string> = {
  GITHUB: (h: string) => `https://github.com/${h}`,
  CODEFORCES: (h: string) => `https://codeforces.com/profile/${h}`,
  LEETCODE: (h: string) => `https://leetcode.com/${h}`,
  GFG: (h: string) => `https://auth.geeksforgeeks.org/user/${h}`,
  HTB: (h: string) => `https://app.hackthebox.com/users/${h}`,
  THM: (h: string) => `https://tryhackme.com/p/${h}`,
};

const STAT_LABELS: Record<string, string> = {
  publicRepos: 'Repos',
  repos: 'Repos',
  totalCommits: 'Commits',
  commits: 'Commits',
  contributions: 'Contributions',
  followers: 'Followers',
  rating: 'Rating',
  maxRating: 'Peak rating',
  rank: 'Rank',
  maxRank: 'Max rank',
  solved: 'Solved',
  totalSolved: 'Solved',
  problemsSolved: 'Solved',
  easySolved: 'Easy',
  mediumSolved: 'Medium',
  hardSolved: 'Hard',
  ownedRoot: 'Root owns',
  rootOwns: 'Root owns',
  systemOwns: 'System owns',
  ownedUser: 'User owns',
  userOwns: 'User owns',
  respect: 'Respect',
  points: 'Platform pts',
  codingScore: 'Score',
  score: 'Score',
  completedRooms: 'Rooms',
  roomsCompleted: 'Rooms',
  badges: 'Badges',
  streak: 'Streak',
};

function humanizeStatKey(key: string): string {
  if (STAT_LABELS[key]) return STAT_LABELS[key]!;
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

function extractParsedMetrics(
  parsedStats?: Record<string, unknown> | null,
): { label: string; value: string }[] {
  if (!parsedStats || typeof parsedStats !== 'object') return [];
  const ignoredKeys = new Set([
    'avatar',
    'avatarUrl',
    'handle',
    'username',
    'daily',
    'calendar',
    'submissionCalendar',
    'heatmap',
    'history',
    'recent',
    'raw',
  ]);

  const entries: { label: string; value: string }[] = [];
  for (const [key, rawVal] of Object.entries(parsedStats)) {
    if (ignoredKeys.has(key) || rawVal === null || rawVal === undefined) continue;
    if (typeof rawVal === 'number') {
      entries.push({
        label: humanizeStatKey(key),
        value: rawVal.toLocaleString(),
      });
    } else if (typeof rawVal === 'string' && rawVal.trim().length > 0 && rawVal.length <= 24) {
      entries.push({
        label: humanizeStatKey(key),
        value: rawVal,
      });
    }
    if (entries.length >= 4) break;
  }
  return entries;
}

// ─── 365-Day Activity Heatmap (Dark & Light Studio Safe) ──────────────────────

function ActivityHeatmap({
  heatmap = [],
  houseCssVar,
  activePlatforms = [],
}: {
  heatmap?: {
    date: string;
    points: number;
    summary?: string;
    details?: Record<string, number>;
  }[];
  houseCssVar: string;
  activePlatforms?: string[];
}) {
  const [filter, setFilter] = useState<string>('All');
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    content: string;
  } | null>(null);

  const availablePlatforms = useMemo(() => {
    return ['All', ...[...(activePlatforms || [])].sort()];
  }, [activePlatforms]);

  const cells = useMemo(() => {
    const map: Record<
      string,
      { points: number; summary?: string; details?: Record<string, number> }
    > = {};
    if (heatmap && Array.isArray(heatmap)) {
      heatmap.forEach(({ date, points, summary, details }) => {
        map[date] = { points, summary, details };
      });
    }
    const today = new Date();
    const result: {
      date: Date | null;
      points: number;
      dateStr: string;
      summary?: string;
      details?: Record<string, number>;
    }[] = [];

    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 364);

    for (let i = 0; i < startDate.getDay(); i++) {
      result.push({ date: null, points: 0, dateStr: '' });
    }

    for (let i = 364; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0]!;
      const data = map[dateStr];
      let points = data?.points ?? 0;

      if (filter !== 'All' && data?.details) {
        points = data.details[filter] ?? 0;
      }

      result.push({
        date: d,
        points,
        dateStr,
        summary: data?.summary,
        details: data?.details,
      });
    }
    return result;
  }, [heatmap, filter]);

  const totalContributions = useMemo(
    () => cells.reduce((sum, c) => sum + (c.date ? c.points : 0), 0),
    [cells],
  );

  const activeDaysCount = useMemo(
    () => cells.filter((c) => c.date && c.points > 0).length,
    [cells],
  );

  const maxPts = Math.max(...cells.map((c) => c.points), 1);
  const weeks: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthLabels: { label: string; weekIndex: number }[] = [];
  let lastMonth = -1;
  weeks.forEach((week, wi) => {
    const validDay = week.find((d) => d.date);
    if (!validDay) return;
    const m = validDay.date!.getMonth();
    if (m !== lastMonth) {
      monthLabels.push({ label: months[m]!, weekIndex: wi });
      lastMonth = m;
    }
  });

  return (
    <div className="w-full rounded-2xl border border-border bg-card p-6 text-card-foreground">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
              365-day <span className="italic text-[#C2410C] dark:text-[#FF7A38]">proof-of-work</span> matrix
            </h3>
            <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tabular-nums">
              {totalContributions.toLocaleString()} events · {activeDaysCount} active days
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Continuous output across linked engineering and security telemetry feeds
          </p>
        </div>

        {availablePlatforms.length > 1 ? (
          <div className="flex flex-wrap gap-1.5">
            {availablePlatforms.map((p) => {
              const isSelected = filter === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFilter(p)}
                  className={cn(
                    'rounded-full border px-3 py-1 font-mono text-xs font-semibold cursor-pointer transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]',
                    isSelected
                      ? 'border-transparent bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E]'
                      : 'border-border bg-secondary/55 text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground',
                  )}
                >
                  {p}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="relative">
        {tooltip ? (
          <div
            style={{ left: tooltip.x, top: tooltip.y - 8 }}
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-popover px-3 py-1.5 text-center font-mono text-[11px] whitespace-pre-line text-popover-foreground shadow-lg tabular-nums"
          >
            {tooltip.content}
          </div>
        ) : null}

        <div className="overflow-x-auto pb-3 no-scrollbar">
          <div
            className="relative mb-1.5 flex h-4 gap-0"
            style={{ minWidth: `${weeks.length * 15}px` }}
          >
            {monthLabels.map(({ label, weekIndex }) => (
              <div
                key={`${label}-${weekIndex}`}
                style={{ left: `${weekIndex * 15}px` }}
                className="absolute font-mono text-[10px] text-muted-foreground"
              >
                {label}
              </div>
            ))}
          </div>

          <div
            className="flex gap-1"
            style={{ minWidth: `${weeks.length * 15}px` }}
          >
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1">
                {week.map((cell, di) => {
                  if (!cell.date) {
                    return (
                      <div key={di} className="size-3 rounded-[3px] bg-transparent" />
                    );
                  }
                  const intensity =
                    cell.points === 0 ? 0 : Math.max(0.32, cell.points / maxPts);
                  const dateFormatted = new Date(cell.dateStr).toLocaleDateString(
                    'en-US',
                    { month: 'short', day: 'numeric', year: 'numeric' },
                  );
                  let tooltipContent =
                    cell.points > 0
                      ? `${cell.points} contributions on ${dateFormatted}`
                      : `No activity on ${dateFormatted}`;
                  if (
                    filter === 'All' &&
                    cell.details &&
                    Object.keys(cell.details).length > 0
                  ) {
                    const detailsText = Object.entries(cell.details)
                      .filter(([, count]) => count > 0)
                      .map(([provider, count]) => `${count} ${provider}`)
                      .join(' · ');
                    if (detailsText) {
                      tooltipContent = `${tooltipContent}\n(${detailsText})`;
                    }
                  }

                  return (
                    <div
                      key={di}
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setTooltip({
                          x: rect.left + rect.width / 2,
                          y: rect.top,
                          content: tooltipContent,
                        });
                      }}
                      onMouseLeave={() => setTooltip(null)}
                      className={cn(
                        'size-3 rounded-[3px] transition-opacity duration-150 hover-fine:hover:ring-1 hover-fine:hover:ring-foreground/45',
                        cell.points === 0 && 'bg-secondary',
                      )}
                      style={
                        cell.points > 0
                          ? { backgroundColor: houseCssVar, opacity: intensity }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-end gap-1.5 font-mono text-[10px] text-muted-foreground">
        <span>Less</span>
        {[0, 0.32, 0.55, 0.8, 1].map((op, i) => (
          <div
            key={i}
            className={cn('size-3 rounded-[3px]', op === 0 && 'bg-secondary')}
            style={
              op > 0 ? { backgroundColor: houseCssVar, opacity: op } : undefined
            }
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

// ─── Main Student Dossier Page ────────────────────────────────────────────────

export function ProfilePortfolio() {
  const { userId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showIntegrationsModal, setShowIntegrationsModal] = useState(false);
  const [showAchievementModal, setShowAchievementModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [hasDismissedOnboarding, setHasDismissedOnboarding] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<'ALL' | 'ACTIVITY' | 'ACHIEVEMENTS'>('ALL');
  const [confirmDeleteCertId, setConfirmDeleteCertId] = useState<string | null>(null);
  const [certActionError, setCertActionError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['profile', userId || user?.id],
    queryFn: async () => {
      const targetId = userId || user?.id;
      if (!targetId) throw new Error('No user ID');
      const res = await api.get(`/users/${targetId}/profile`);
      return res.data as ProfileData;
    },
    enabled: !!(userId || user?.id),
  });

  const { data: transferStatus } = useQuery({
    queryKey: ['house-transfer', userId || 'me'],
    queryFn: async () => {
      const res = await api.get('/users/me/house-transfer');
      return res.data as { hasPending?: boolean };
    },
    enabled: (!userId || userId === user?.id) && !!user,
  });

  const deleteCertMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/integrations/certs/${id}`);
    },
    onSuccess: () => {
      setConfirmDeleteCertId(null);
      setCertActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err: unknown) => {
      const msg =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { error?: string } } }).response?.data?.error === 'string'
          ? (err as { response: { data: { error: string } } }).response.data.error
          : 'Failed to delete certificate.';
      setCertActionError(msg);
      setConfirmDeleteCertId(null);
    },
  });

  const handleViewCertificate = async (id: string) => {
    setCertActionError(null);
    try {
      const res = await api.get(`/integrations/certs/${id}/view`);
      if (res.data.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setCertActionError('Could not open certificate preview. Please try again.');
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-6xl justify-center px-4 py-20">
        <CryptidCipherLoader
          label="Operative Dossier"
          phrases={[
            'Decrypting student dossier…',
            'Verifying seasonal house ledger…',
            'Checking cryptographic seals…',
          ]}
        />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-house-red/25 bg-house-red/10 p-6 font-mono text-sm text-house-red">
          Operative dossier not found.
        </div>
      </div>
    );
  }

  const profile: ProfileData = data;
  const isOwner = !userId || userId === user?.id;
  const housePalette = resolveHousePalette(profile.house);
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/profile/${profile.id}`
      : `/profile/${profile.id}`;

  const syncByProvider = new Map(
    (profile.syncs || []).map((s) => [s.provider, s]),
  );

  // Dossier readiness check (calm dismissible strip instead of intrusive auto-popup modal)
  const hasIdentity = Boolean(profile.bio && profile.workDomain);
  const hasLinkedAccounts = (profile.profileLinks?.length ?? 0) > 0;
  const hasCredentials =
    (profile.achievements?.length ?? 0) > 0 ||
    (profile.certificates?.length ?? 0) > 0;
  const completedStages =
    (hasIdentity ? 1 : 0) + (hasLinkedAccounts ? 1 : 0) + (hasCredentials ? 1 : 0);
  const readinessPct = Math.round((completedStages / 3) * 100);
  const showReadinessStrip =
    isOwner && completedStages < 3 && !hasDismissedOnboarding;

  const anchoredCount =
    (profile.achievements || []).filter((a) => a.isAnchored || a.blockchainTxHash)
      .length +
    (profile.certificates || []).filter((c) => c.isAnchored || c.blockchainTxHash)
      .length;

  return (
    <main className="w-full pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6 font-sans">
        {/* ── Calm Dismissible Dossier Readiness Card (Owner Only) ─────────── */}
        {showReadinessStrip ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setHasDismissedOnboarding(true)}
              aria-label="Dismiss readiness guide"
              className="absolute top-3.5 right-3.5 z-10 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
            >
              <X size={14} />
            </button>
            <ProgressRingCard
              compact
              title="Dossier Readiness"
              subtitle="Complete all 3 verification pillars so faculty & recruiters see your full proof of work."
              progress={readinessPct}
              valueText={`${completedStages}/3`}
              progressLabel="Ready"
              ringStartColor="#FF5400"
              ringEndColor={housePalette.color}
              stages={[
                {
                  label: '1. Specialization & bio summary',
                  value: hasIdentity ? 100 : 20,
                  displayValue: hasIdentity ? 'Done' : 'Pending',
                  color: hasIdentity ? 'bg-house-green' : 'bg-[#FF5400]',
                },
                {
                  label: '2. Linked telemetry handles (GitHub / HTB / CF)',
                  value: hasLinkedAccounts ? 100 : 0,
                  displayValue: hasLinkedAccounts
                    ? `${profile.profileLinks.length} linked`
                    : '0 linked',
                  color: hasLinkedAccounts ? 'bg-house-green' : 'bg-[#FF5400]',
                },
                {
                  label: '3. Anchored certificates or CTF wins',
                  value: hasCredentials ? 100 : 0,
                  displayValue: hasCredentials ? 'Verified' : 'Add proof',
                  color: hasCredentials ? 'bg-house-green' : 'bg-[#FF5400]',
                },
              ]}
              footerSlot={
                <div className="flex flex-wrap items-center gap-2">
                  {!hasIdentity ? (
                    <button
                      type="button"
                      onClick={() => setShowProfileEditor(true)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 text-xs font-semibold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                    >
                      <Settings01Icon size={14} />
                      <span>Edit profile</span>
                    </button>
                  ) : null}
                  {!hasLinkedAccounts ? (
                    <button
                      type="button"
                      onClick={() => setShowIntegrationsModal(true)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/80 active:scale-[0.97]"
                    >
                      <CodeIcon size={14} />
                      <span>Link accounts</span>
                    </button>
                  ) : null}
                  {!hasCredentials ? (
                    <button
                      type="button"
                      onClick={() => setShowCertificateModal(true)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/80 active:scale-[0.97]"
                    >
                      <FileCheckIcon size={14} />
                      <span>Upload cert</span>
                    </button>
                  ) : null}
                </div>
              }
            />
          </div>
        ) : null}

        {/* ── Architectural House Dossier Hero & Seasonal Standing ────────── */}
        <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0B0A09] text-[#F4EFEA]">
          {/* Curated House Fluted-Glass Gradient Backdrop */}
          <img
            src={housePalette.artwork}
            alt={housePalette.artworkAlt}
            style={{ objectPosition: housePalette.artworkPosition }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-88"
          />

          {/* Calibrated Directional Scrims: Glossy Fluted Light & Locked WCAG AA+ Contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/90 via-[#0B0A09]/56 to-[#0B0A09]/18"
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

          <div className="relative z-10 p-6 sm:p-8 md:p-10">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              {/* Left: Avatar + Name + House + Bio */}
              <div className="flex flex-col sm:flex-row items-start gap-5 min-w-0 flex-1">
                <div className="group relative size-24 sm:size-28 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06]">
                  <img
                    src={
                      profile.avatar?.startsWith('data:image')
                        ? profile.avatar
                        : `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(
                            profile.avatar || profile.name,
                          )}&backgroundColor=transparent`
                    }
                    alt={profile.name}
                    className="size-full object-cover"
                  />
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setShowAvatarModal(true)}
                      aria-label="Change avatar"
                      className="absolute inset-0 flex items-center justify-center bg-[#0B0A09]/70 text-[#F4EFEA] opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                    >
                      <Pencil size={18} />
                    </button>
                  ) : null}
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]"
                      style={{ color: housePalette.darkHex }}
                    >
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-[2px]"
                        style={{ backgroundColor: housePalette.darkHex }}
                      />
                      <span>
                        {housePalette.code} &middot; {housePalette.name}
                      </span>
                    </span>

                    {anchoredCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#F4EFEA] tabular-nums">
                        <IdVerifiedIcon size={13} className="text-[#FF7A38]" />
                        {anchoredCount} on-chain {anchoredCount === 1 ? 'proof' : 'proofs'}
                      </span>
                    ) : null}

                    {isOwner ? (
                      transferStatus?.hasPending ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                          <Clock size={11} />
                          Transfer pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowTransferModal(true)}
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D6CFC7] transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-white/30 hover-fine:hover:bg-white/10 hover-fine:hover:text-[#F4EFEA] cursor-pointer"
                        >
                          <ArrowLeftRight size={11} />
                          <span>Transfer house</span>
                        </button>
                      )
                    ) : null}
                  </div>

                  <h1 className="font-display-condensed text-4xl sm:text-5xl font-bold tracking-tight text-[#F4EFEA] leading-[1.02]">
                    {profile.name}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#B5AEA7]">
                    {profile.workDomain ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F4EFEA]">
                        <Briefcase size={13} className="text-[#FF7A38]" />
                        {profile.workDomain}
                      </span>
                    ) : (
                      <span className="text-[#D6CFC7]">{housePalette.domain}</span>
                    )}
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#B5AEA7]">
                      <Calendar size={13} />
                      Operative since{' '}
                      {new Date(profile.memberSince).toLocaleDateString('en-US', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>

                  {profile.bio ? (
                    <p className="max-w-2xl text-sm leading-relaxed text-[#D6CFC7] pt-1">
                      {profile.bio}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Right: Share Dossier + Owner Edit Action */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <CopyButton
                  value={shareUrl}
                  label="Share dossier"
                  copiedLabel="URL copied"
                  size="sm"
                  className="border-white/25 bg-[#0B0A09]/65 text-[#F4EFEA] shadow-none backdrop-blur-sm hover-fine:hover:border-white/40 hover-fine:hover:bg-[#0B0A09]/80"
                />
                {isOwner ? (
                  <button
                    type="button"
                    onClick={() => setShowProfileEditor(true)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#F4EFEA] px-3.5 text-xs font-semibold text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.97]"
                  >
                    <Settings01Icon size={14} />
                    <span>Edit dossier</span>
                  </button>
                ) : null}
              </div>
            </div>

            {/* ── Current Semester Standing Hairline Telemetry Strip ── */}
            <div className="mt-8 border-t border-white/12 pt-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <TrophyIcon size={15} className="text-[#FF7A38]" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F4EFEA]">
                    Current Semester Standing
                  </span>
                </div>
                <p className="text-xs text-[#B5AEA7]">
                  Term points reset each semester; verified credentials and synced stats remain permanent.
                </p>
              </div>

              <div className="grid grid-cols-1 divide-y divide-white/12 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
                <div className="py-3 sm:py-1 sm:pr-6">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B5AEA7]">
                    Term Points
                  </span>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span
                      className="font-display-condensed text-3xl sm:text-4xl font-bold tabular-nums"
                      style={{ color: housePalette.darkHex }}
                    >
                      {profile.points.toLocaleString()}
                    </span>
                    <span className="font-mono text-xs font-medium text-[#B5AEA7]">
                      pts
                    </span>
                  </div>
                </div>

                <div className="py-3 sm:py-1 sm:px-6">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B5AEA7]">
                    Department Standing
                  </span>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-display-condensed text-3xl sm:text-4xl font-bold text-[#F4EFEA] tabular-nums">
                      Dept #{profile.rankOverall}
                    </span>
                    <Link
                      to="/leaderboard"
                      className="font-mono text-[11px] font-semibold text-[#FF7A38] hover-fine:hover:underline"
                    >
                      Standings ↗
                    </Link>
                  </div>
                </div>

                <div className="py-3 sm:py-1 sm:pl-6">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B5AEA7]">
                    {housePalette.name} Rank
                  </span>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-display-condensed text-3xl sm:text-4xl font-bold text-[#F4EFEA] tabular-nums">
                      {profile.rankInHouse !== null
                        ? `House #${profile.rankInHouse}`
                        : 'House —'}
                    </span>
                    <span className="font-mono text-[11px] text-[#B5AEA7]">
                      {housePalette.shortName} roster
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Permanent Proof of Work Section Divider ───────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-border pb-3 pt-2">
          <div className="flex items-center gap-2.5">
            <Layers01Icon size={18} className="text-[#FF5400]" />
            <h2 className="font-display-condensed text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Permanent <span className="italic text-[#C2410C] dark:text-[#FF7A38]">proof</span> of work.
            </h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            Non-resetting credentials, live platform output &amp; cryptographic notary records
          </span>
        </div>

        {/* ── Two-Column Bento Grid ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (5 cols): Synced Telemetry + Technical Skills + Badges */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            {/* 1. Synced External Telemetry Cards */}
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-xl border border-border bg-secondary text-foreground">
                    <CodeIcon size={16} />
                  </div>
                  <div>
                    <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                      Synced telemetry
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      Verified external platform output
                    </p>
                  </div>
                </div>
                {isOwner ? (
                  <button
                    type="button"
                    onClick={() => setShowIntegrationsModal(true)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-3 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary active:scale-[0.97]"
                  >
                    <Settings01Icon size={13} />
                    <span>Manage</span>
                  </button>
                ) : null}
              </div>

              {profile.profileLinks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-7 px-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    {isOwner
                      ? 'Link GitHub, HackTheBox, or Codeforces to showcase live proof-of-work stats.'
                      : 'No public external telemetry platforms linked yet.'}
                  </p>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setShowIntegrationsModal(true)}
                      className="mt-3 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#FF5400] px-4 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                    >
                      <Plus size={13} />
                      <span>Connect platforms</span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {profile.profileLinks.map((link) => {
                    const sync = syncByProvider.get(link.provider);
                    const metrics = extractParsedMetrics(sync?.parsedStats);
                    const statusUpper = (sync?.status || '').toUpperCase();
                    const isSyncedOk =
                      statusUpper === 'SYNCED' || statusUpper === 'COMPLETED';
                    const isFailed = statusUpper === 'FAILED';
                    const lastSyncDate = sync?.lastSyncedAt
                      ? new Date(sync.lastSyncedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })
                      : null;

                    return (
                      <div
                        key={link.provider}
                        className="rounded-xl border border-border bg-secondary/30 p-3.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground">
                              {PROVIDER_ICONS[link.provider] ?? <CodeIcon size={15} />}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-foreground">
                                  {PROVIDER_NAMES[link.provider] ?? link.provider}
                                </span>
                                <span
                                  title={
                                    isSyncedOk
                                      ? 'Telemetry verified'
                                      : isFailed
                                        ? 'Last sync failed'
                                        : 'Sync pending'
                                  }
                                  className={cn(
                                    'size-2 shrink-0 rounded-full',
                                    isSyncedOk
                                      ? 'bg-house-green'
                                      : isFailed
                                        ? 'bg-house-red'
                                        : 'bg-accent-amber',
                                  )}
                                />
                              </div>
                              {lastSyncDate ? (
                                <span className="block font-mono text-[10px] text-muted-foreground tabular-nums">
                                  Synced {lastSyncDate}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <a
                            href={
                              PROVIDER_URLS[link.provider]?.(link.externalHandle) ||
                              '#'
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[11px] font-medium text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400]"
                          >
                            <span className="max-w-[110px] truncate">
                              {link.provider === 'HTB'
                                ? `#${link.externalHandle}`
                                : link.externalHandle}
                            </span>
                            <ArrowUpRight size={12} />
                          </a>
                        </div>

                        {metrics.length > 0 ? (
                          <div className="mt-3 grid grid-cols-2 gap-2 pt-2.5 border-t border-border/70">
                            {metrics.map((m) => (
                              <div
                                key={m.label}
                                className="rounded-lg border border-border/70 bg-card px-2.5 py-1.5"
                              >
                                <span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground truncate">
                                  {m.label}
                                </span>
                                <span className="block font-mono text-xs font-bold text-foreground tabular-nums truncate">
                                  {m.value}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Technical Skills (Hidden if empty on public recruiter view) */}
            {profile.skills.length > 0 || isOwner ? (
              <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                    Technical arsenal
                  </h3>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setShowProfileEditor(true)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-secondary/60 text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
                      title="Edit skills"
                    >
                      <Pencil size={13} />
                    </button>
                  ) : null}
                </div>

                {profile.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.skills.map((skill, idx) => (
                      <span
                        key={`${skill}-${idx}`}
                        className="rounded-full border border-border bg-secondary/55 px-3 py-1 text-xs font-medium text-foreground"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Add your core security tools, languages, and frameworks in Edit dossier.
                  </p>
                )}
              </div>
            ) : null}

            {/* 3. Earned Badges */}
            {profile.badges.length > 0 || isOwner ? (
              <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Award01Icon size={17} className="text-accent-amber" />
                    <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                      Department honors &amp; badges
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {profile.badges.length}
                  </span>
                </div>
                <BadgeWallet
                  badges={profile.badges}
                  emptyMessage="Earn merit badges through seasonal milestones and the Perks Store."
                />
              </div>
            ) : null}
          </div>

          {/* RIGHT COLUMN (7 cols): Achievements, Certifications, Experience & Seasonal Ledger */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* 1. Verified Achievements */}
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
                    <TrophyIcon size={16} />
                  </div>
                  <div>
                    <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                      Verified achievements
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      CTFs, hackathons, publications &amp; Polygon Amoy notary proofs
                    </p>
                  </div>
                </div>

                {isOwner ? (
                  <button
                    type="button"
                    onClick={() => setShowAchievementModal(true)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#FF5400] px-3.5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97]"
                  >
                    <Plus size={14} />
                    <span>Log achievement</span>
                  </button>
                ) : null}
              </div>

              {profile.achievements && profile.achievements.length > 0 ? (
                <div className="space-y-3">
                  {profile.achievements.map((ach) => {
                    const isVerifiedProof =
                      ach.isAnchored || Boolean(ach.blockchainTxHash);
                    return (
                      <div
                        key={ach.id}
                        className="rounded-xl border border-border bg-secondary/30 p-4 space-y-2.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/50"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-semibold text-foreground">
                              {ach.title}
                            </h4>
                            <p className="mt-0.5 text-xs font-medium text-[#C2410C] dark:text-[#FF7A38]">
                              {ach.position}
                              {ach.prize ? ` · ${ach.prize}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {ach.category}
                            </span>
                            <span className="font-mono text-xs text-muted-foreground tabular-nums">
                              {new Date(ach.date).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>

                        {/* Evidence Image Thumbnails */}
                        {ach.images && ach.images.length > 0 ? (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {ach.images.map((imgSrc, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  setPreviewImage({
                                    src: imgSrc,
                                    title: `${ach.title} — Evidence ${idx + 1}`,
                                  })
                                }
                                className="group relative size-14 overflow-hidden rounded-lg border border-border bg-card cursor-pointer transition-transform duration-150 ease-[var(--ease-out)] hover-fine:hover:scale-[1.04]"
                              >
                                <img
                                  src={imgSrc}
                                  alt={`${ach.title} evidence ${idx + 1}`}
                                  className="size-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        ) : null}

                        {/* On-Chain Notary Verification Links */}
                        {isVerifiedProof ? (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
                            <Link
                              to={`/verify/${ach.id}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-house-green/30 bg-house-green/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-house-green transition-colors duration-150 hover-fine:hover:bg-house-green/20"
                            >
                              <ShieldCheckIcon size={13} />
                              <span>Verify proof</span>
                            </Link>

                            {ach.blockchainTxHash ? (
                              <a
                                href={`https://amoy.polygonscan.com/tx/${ach.blockchainTxHash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:text-foreground"
                              >
                                <span>PolygonScan</span>
                                <span aria-hidden="true">↗</span>
                              </a>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-8 px-4 text-center text-sm text-muted-foreground">
                  No verified competition or research achievements logged yet.
                </div>
              )}
            </div>

            {/* 2. Certifications (Hidden if empty on public recruiter view) */}
            {profile.certificates.length > 0 || isOwner ? (
              <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-xl border border-accent-amber/30 bg-accent-amber/12 text-accent-amber">
                      <FileCheckIcon size={16} />
                    </div>
                    <div>
                      <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                        Certifications &amp; licenses
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        Vault-stored credentials &amp; cryptographic hashes
                      </p>
                    </div>
                  </div>

                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setShowCertificateModal(true)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-3.5 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary active:scale-[0.97]"
                    >
                      <Plus size={13} />
                      <span>Upload cert</span>
                    </button>
                  ) : null}
                </div>

                {certActionError ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-house-red/25 bg-house-red/10 px-3.5 py-2 text-xs text-house-red">
                    <span className="flex items-center gap-2">
                      <AlertCircle size={14} className="shrink-0" />
                      {certActionError}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCertActionError(null)}
                      className="cursor-pointer font-semibold"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : null}

                {profile.certificates.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {profile.certificates.map((cert) => {
                      const isAnchoredCert =
                        cert.isAnchored || Boolean(cert.blockchainTxHash);
                      const isConfirmingDelete = confirmDeleteCertId === cert.id;

                      return (
                        <div
                          key={cert.id}
                          className="group flex flex-col justify-between rounded-xl border border-border bg-secondary/30 p-3.5 gap-3 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/55"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleViewCertificate(cert.id)}
                              className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                            >
                              <FileCheckIcon
                                size={18}
                                className="mt-0.5 shrink-0 text-accent-amber"
                              />
                              <div className="min-w-0">
                                <span className="block truncate text-sm font-semibold text-foreground hover-fine:group-hover:text-[#FF5400] transition-colors duration-150">
                                  {cert.name}
                                </span>
                                <span className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                                  {new Date(cert.createdAt).toLocaleDateString(
                                    'en-US',
                                    {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    },
                                  )}
                                  <ExternalLink size={10} />
                                </span>
                              </div>
                            </button>

                            {isOwner && !isConfirmingDelete ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteCertId(cert.id);
                                }}
                                aria-label="Delete certificate"
                                className="rounded-lg p-1.5 text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-house-red/10 hover-fine:hover:text-house-red cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            ) : null}
                          </div>

                          {/* Inline two-step delete confirmation (replaces window.confirm/alert) */}
                          {isConfirmingDelete ? (
                            <div className="flex items-center justify-between gap-2 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-1.5">
                              <span className="text-[11px] font-medium text-house-red">
                                Delete credential?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCertId(null)}
                                  className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={deleteCertMutation.isPending}
                                  onClick={() => deleteCertMutation.mutate(cert.id)}
                                  className="inline-flex items-center gap-1 rounded-md bg-house-red px-2 py-0.5 text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                                >
                                  {deleteCertMutation.isPending ? (
                                    <CryptidStrobeSpinner size={11} aria-hidden />
                                  ) : null}
                                  <span>Confirm</span>
                                </button>
                              </div>
                            </div>
                          ) : isAnchoredCert ? (
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/70">
                              <Link
                                to={`/verify/${cert.id}`}
                                className="inline-flex items-center gap-1 rounded-full border border-house-green/30 bg-house-green/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-house-green transition-colors duration-150 hover-fine:hover:bg-house-green/20"
                              >
                                <ShieldCheckIcon size={12} />
                                <span>Verify proof</span>
                              </Link>
                              {cert.blockchainTxHash ? (
                                <a
                                  href={`https://amoy.polygonscan.com/tx/${cert.blockchainTxHash}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground transition-colors duration-150 hover-fine:hover:text-foreground"
                                >
                                  <span>PolygonScan ↗</span>
                                </a>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Upload PDF or image certificates to earn verified standing points.
                  </p>
                )}
              </div>
            ) : null}

            {/* 3. Work Experience (Hidden if empty on public recruiter view) */}
            {profile.workExperiences.length > 0 || isOwner ? (
              <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-xl border border-border bg-secondary text-foreground">
                      <Layers01Icon size={16} />
                    </div>
                    <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                      Experience &amp; security roles
                    </h3>
                  </div>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setShowProfileEditor(true)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-secondary/60 text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
                      title="Edit experience"
                    >
                      <Pencil size={13} />
                    </button>
                  ) : null}
                </div>

                {profile.workExperiences.length > 0 ? (
                  <div className="space-y-5">
                    {profile.workExperiences.map((exp) => (
                      <div
                        key={exp.id}
                        className="relative pl-5 before:absolute before:top-2 before:bottom-[-20px] before:left-0 last:before:hidden before:w-px before:bg-border"
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: housePalette.color }}
                          className="absolute top-2 left-[-3.5px] size-2 rounded-full ring-4 ring-card"
                        />
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-semibold text-foreground">
                              {exp.role}
                            </h4>
                            <p className="text-xs font-medium text-muted-foreground">
                              {exp.company}
                            </p>
                          </div>
                          <span className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                            {exp.duration}
                          </span>
                        </div>
                        {exp.description ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                            {exp.description}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Log internships, research labs, or CTF team leadership roles in Edit dossier.
                  </p>
                )}
              </div>
            ) : null}

            {/* 4. Seasonal Point Ledger (Deltas + Reason + Date) */}
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                    Seasonal point ledger
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Audited point awards &amp; perk redemptions for the active term
                  </p>
                </div>

                <SegmentedToggleButton
                  size="sm"
                  value={ledgerFilter}
                  onValueChange={(val) =>
                    setLedgerFilter(val as 'ALL' | 'ACTIVITY' | 'ACHIEVEMENTS')
                  }
                  options={[
                    { value: 'ALL', label: 'All' },
                    { value: 'ACTIVITY', label: 'Sync & Perks' },
                    { value: 'ACHIEVEMENTS', label: 'Awards' },
                  ]}
                />
              </div>

              <div className="max-h-[340px] overflow-y-auto pr-1 no-scrollbar">
                <TransactionHistory
                  transactions={profile.recentTransactions}
                  filterType={ledgerFilter}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Full-Width 365-Day Activity Matrix ───────────────────────────── */}
        <ActivityHeatmap
          heatmap={profile.heatmap}
          houseCssVar={housePalette.color}
          activePlatforms={profile.activePlatforms}
        />
      </div>

      {/* ── Modals ───────────────────────────────────────────────────────────── */}
      {showTransferModal ? (
        <HouseTransferModal
          currentHouse={profile.house}
          onClose={() => setShowTransferModal(false)}
          onSuccess={() => {
            setShowTransferModal(false);
            void queryClient.invalidateQueries({ queryKey: ['house-transfer', 'me'] });
          }}
        />
      ) : null}

      {showIntegrationsModal ? (
        <IntegrationsModal onClose={() => setShowIntegrationsModal(false)} />
      ) : null}

      {showAchievementModal ? (
        <AchievementModal
          onClose={() => setShowAchievementModal(false)}
          onSuccess={() => setShowAchievementModal(false)}
        />
      ) : null}

      {showAvatarModal ? (
        <AvatarModal
          currentAvatar={profile.avatar}
          onClose={() => setShowAvatarModal(false)}
        />
      ) : null}

      {showProfileEditor ? (
        <ProfileEditorModal
          initialData={{
            bio: profile.bio,
            workDomain: profile.workDomain,
            walletAddress: profile.walletAddress,
            skills: profile.skills || [],
            workExperiences: profile.workExperiences || [],
          }}
          onClose={() => setShowProfileEditor(false)}
          isOnboarding={false}
        />
      ) : null}

      {showCertificateModal ? (
        <CertificateUploadModal onClose={() => setShowCertificateModal(false)} />
      ) : null}

      {previewImage ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setPreviewImage(null);
          }}
        >
          <DialogContent className="sm:max-w-2xl bg-card text-card-foreground border-border">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-foreground">
                {previewImage.title}
              </DialogTitle>
            </DialogHeader>
            <div className="overflow-hidden rounded-xl border border-border bg-secondary">
              <img
                src={previewImage.src}
                alt={previewImage.title}
                className="max-h-[70vh] w-full object-contain"
              />
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </main>
  );
}
