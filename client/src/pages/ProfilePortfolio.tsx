import { useEffect, useRef, useState, useMemo, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  SiGithub,
  SiCodeforces,
  SiHackthebox,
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
import { getHousePalette, resolveHousePalette } from '@/lib/houses';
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
import { formatBatchBadge } from 'shared';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '@/lib/cn';
import { IntegrationsModal } from '../components/IntegrationsModal';
import { TransactionHistory } from '../components/TransactionHistory';
import { HouseTransferModal } from '../components/HouseTransferModal';
import { AchievementModal } from '../components/AchievementModal';
import { CATEGORY_DISPLAY_LABELS, EVENT_LEVEL_SHORT_LABELS, type EventLevel } from 'shared';
import { AvatarModal } from '../components/AvatarModal';
import {
  ProfileEditorModal,
  type ProfileEditorSection,
} from '../components/ProfileEditorModal';
import { CertificateUploadModal } from '../components/CertificateUploadModal';
import { BadgeWallet } from '../components/BadgeWallet';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProfileData {
  id: string;
  name: string;
  role?: 'STUDENT' | 'TEACHER' | 'IAM';
  house: 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';
  points: number;
  admissionYear?: number | null;
  yearOfStudy?: number | null;
  yearLabel?: string | null;
  batchLabel?: string | null;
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
    status?: string;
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
    eventLevel?: string | null;
    proofUrl?: string | null;
    cveId?: string | null;
    suggestedPoints?: number | null;
    date: string;
    prize: string | null;
    status?: string;
    pointsAwarded?: number | null;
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

type SubmissionStatusKind = 'pending' | 'approved' | 'rejected';

function getSubmissionStatusMeta(rawStatus?: string): {
  kind: SubmissionStatusKind;
  label: string;
  badgeClass: string;
  cardClass: string;
  sortWeight: number;
} {
  const upper = (rawStatus || 'APPROVED').toUpperCase();
  if (upper === 'APPROVED') {
    return {
      kind: 'approved',
      label: 'Approved',
      badgeClass:
        'border-house-green/30 bg-house-green/10 text-house-green',
      cardClass:
        'border-border bg-secondary/30 hover-fine:hover:bg-secondary/50',
      sortWeight: 1,
    };
  }
  if (upper.startsWith('REJECTED')) {
    return {
      kind: 'rejected',
      label: 'Rejected',
      badgeClass:
        'border-house-red/30 bg-house-red/10 text-house-red',
      cardClass:
        'border-house-red/30 bg-house-red/[0.04] hover-fine:hover:bg-house-red/[0.07]',
      sortWeight: 2,
    };
  }
  return {
    kind: 'pending',
    label: 'Pending review',
    badgeClass:
      'border-accent-amber/40 bg-accent-amber/14 text-amber-800 dark:text-amber-300',
    cardClass:
      'border-accent-amber/35 bg-accent-amber/[0.05] hover-fine:hover:bg-accent-amber/[0.08]',
    sortWeight: 0,
  };
}

// ─── Platform Metadata ────────────────────────────────────────────────────────

const SUPPORTED_PROVIDERS = new Set([
  'GITHUB',
  'HTB',
  'CODEFORCES',
  'LEETCODE',
  'GFG',
]);

const PROVIDER_NAMES: Record<string, string> = {
  GITHUB: 'GitHub',
  HTB: 'HackTheBox',
  CODEFORCES: 'Codeforces',
  LEETCODE: 'LeetCode',
  GFG: 'GeeksforGeeks',
};

const PROVIDER_ICONS: Record<string, ReactNode> = {
  GITHUB: <SiGithub size={16} />,
  HTB: <SiHackthebox size={16} />,
  CODEFORCES: <SiCodeforces size={16} />,
  LEETCODE: <SiLeetcode size={16} />,
  GFG: <SiGeeksforgeeks size={16} />,
};

const PROVIDER_URLS: Record<string, (h: string) => string> = {
  GITHUB: (h: string) => `https://github.com/${h}`,
  HTB: (h: string) => `https://app.hackthebox.com/profile/${h}`,
  CODEFORCES: (h: string) => `https://codeforces.com/profile/${h}`,
  LEETCODE: (h: string) => `https://leetcode.com/u/${h}`,
  GFG: (h: string) => `https://www.geeksforgeeks.org/user/${h}/`,
};

const STAT_LABELS: Record<string, string> = {
  // GitHub (canonical + legacy snake_case)
  publicRepos: 'Public repos',
  public_repos: 'Public repos',
  repos: 'Repos',
  followers: 'Followers',
  publicGists: 'Public gists',
  public_gists: 'Public gists',
  totalContributions: '365d contributions',
  contributions: 'Contributions',
  totalCommits: 'Commits',
  commits: 'Commits',
  score: 'Score',
  // HackTheBox
  userOwns: 'User owns',
  ownedUser: 'User owns',
  systemOwns: 'System owns',
  rootOwns: 'Root owns',
  ownedRoot: 'Root owns',
  challengeSolves: 'Challenge solves',
  rank: 'Rank',
  ranking: 'Global rank',
  points: 'Platform pts',
  respects: 'Respects',
  respect: 'Respects',
  // Codeforces
  rating: 'Rating',
  maxRating: 'Peak rating',
  maxRank: 'Peak rank',
  solvedCount: 'Solved',
  // LeetCode
  totalSolved: 'Total solved',
  solved: 'Solved',
  problemsSolved: 'Solved',
  easySolved: 'Easy',
  mediumSolved: 'Medium',
  hardSolved: 'Hard',
  contestRating: 'Contest rating',
  contestGlobalRanking: 'Contest rank',
  contestsAttended: 'Contests',
  streak: 'Streak',
  // GeeksforGeeks
  codingScore: 'Coding score',
  totalProblemsSolved: 'Problems solved',
  instituteRank: 'Institute rank',
  currentStreak: 'Current streak',
  maxStreak: 'Max streak',
  basicSolved: 'Basic',
  badges: 'Badges',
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
    if (
      key.startsWith('_') ||
      ignoredKeys.has(key) ||
      rawVal === null ||
      rawVal === undefined
    ) {
      continue;
    }
    if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      entries.push({
        label: humanizeStatKey(key),
        value: rawVal.toLocaleString(),
      });
    } else if (typeof rawVal === 'string' && rawVal.trim().length > 0 && rawVal.length <= 40) {
      entries.push({
        label: humanizeStatKey(key),
        value: rawVal.trim(),
      });
    }
    if (entries.length >= 6) break;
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
    const filtered = (activePlatforms || []).filter((p) => {
      const upper = p.trim().toUpperCase();
      return upper !== 'THM' && upper !== 'TRYHACKME';
    });
    return ['All', ...filtered.sort()];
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
              Activity over the last <span className="italic text-[#C2410C] dark:text-[#FF7A38]">365 days</span>
            </h3>
            <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tabular-nums">
              {totalContributions.toLocaleString()} events · {activeDaysCount} active days
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Activity from your linked coding and security platforms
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
  const [integrationsInitialPlatform, setIntegrationsInitialPlatform] =
    useState<string | undefined>(undefined);
  const [showAchievementModal, setShowAchievementModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [profileEditorSection, setProfileEditorSection] =
    useState<ProfileEditorSection | null>(null);
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [hasDismissedOnboarding, setHasDismissedOnboarding] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<'ALL' | 'ACTIVITY' | 'ACHIEVEMENTS'>('ALL');
  const [confirmDeleteCertId, setConfirmDeleteCertId] = useState<string | null>(null);
  const [certActionError, setCertActionError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const triggerSavedBanner = (message: string) => {
    setSavedBanner(message);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setSavedBanner(null);
    }, 4000);
  };

  const openIntegrationsModal = (platformId?: string) => {
    setIntegrationsInitialPlatform(platformId);
    setShowIntegrationsModal(true);
  };

  const isIamSelfProfile = !userId && user?.role === 'IAM';

  const { data, isLoading, error } = useQuery({
    queryKey: ['profile', userId || user?.id],
    queryFn: async () => {
      const targetId = userId || user?.id;
      if (!targetId) throw new Error('No user ID');
      const res = await api.get(`/users/${targetId}/profile`);
      return res.data as ProfileData;
    },
    enabled: !isIamSelfProfile && !!(userId || user?.id),
  });

  const { data: transferStatus } = useQuery({
    queryKey: ['house-transfer', userId || 'me'],
    queryFn: async () => {
      const res = await api.get('/users/me/house-transfer');
      return res.data as {
        hasPending?: boolean;
        request?: {
          targetHouse?: string;
          createdAt?: string;
        } | null;
      };
    },
    enabled: !isIamSelfProfile && (!userId || userId === user?.id) && !!user,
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
          : 'Could not delete certificate. Refresh the page and try again.';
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
          label="Profile"
          phrases={[
            'Loading profile…',
          ]}
        />
      </div>
    );
  }

  if (isIamSelfProfile) {
    return <Navigate to="/admin" replace />;
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-house-red/25 bg-house-red/10 p-6 font-mono text-sm text-house-red">
          Profile not found. Check the link or return to the leaderboard.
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

  const supportedProfileLinks = (profile.profileLinks || []).filter((link) =>
    SUPPORTED_PROVIDERS.has(link.provider.toUpperCase()),
  );

  const syncByProvider = new Map(
    (profile.syncs || []).map((s) => [s.provider.toUpperCase(), s]),
  );

  // Dossier readiness check (calm dismissible strip instead of intrusive auto-popup modal)
  const hasIdentity = Boolean(profile.bio && profile.workDomain);
  const hasLinkedAccounts = supportedProfileLinks.length > 0;
  const hasCredentials =
    (profile.achievements?.length ?? 0) > 0 ||
    (profile.certificates?.length ?? 0) > 0;
  const completedStages =
    (hasIdentity ? 1 : 0) + (hasLinkedAccounts ? 1 : 0) + (hasCredentials ? 1 : 0);
  const readinessPct = Math.round((completedStages / 3) * 100);
  const showReadinessStrip =
    isOwner && completedStages < 3 && !hasDismissedOnboarding;

  const anchoredCount =
    (profile.achievements || []).filter(
      (a) =>
        getSubmissionStatusMeta(a.status).kind === 'approved' &&
        (a.isAnchored || Boolean(a.blockchainTxHash)),
    ).length +
    (profile.certificates || []).filter(
      (c) =>
        getSubmissionStatusMeta(c.status).kind === 'approved' &&
        (c.isAnchored || Boolean(c.blockchainTxHash)),
    ).length;

  const sortedAchievements = isOwner
    ? [...(profile.achievements || [])].sort(
        (a, b) =>
          getSubmissionStatusMeta(a.status).sortWeight -
          getSubmissionStatusMeta(b.status).sortWeight,
      )
    : profile.achievements || [];

  const sortedCertificates = isOwner
    ? [...(profile.certificates || [])].sort(
        (a, b) =>
          getSubmissionStatusMeta(a.status).sortWeight -
          getSubmissionStatusMeta(b.status).sortWeight,
      )
    : profile.certificates || [];

  const pendingAchievementsCount = sortedAchievements.filter(
    (a) => getSubmissionStatusMeta(a.status).kind === 'pending',
  ).length;
  const rejectedAchievementsCount = sortedAchievements.filter(
    (a) => getSubmissionStatusMeta(a.status).kind === 'rejected',
  ).length;

  const pendingCertsCount = sortedCertificates.filter(
    (c) => getSubmissionStatusMeta(c.status).kind === 'pending',
  ).length;
  const rejectedCertsCount = sortedCertificates.filter(
    (c) => getSubmissionStatusMeta(c.status).kind === 'rejected',
  ).length;

  const pendingTransferTarget = getHousePalette(
    transferStatus?.request?.targetHouse,
  );
  const pendingTransferDate = transferStatus?.request?.createdAt
    ? new Date(transferStatus.request.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <main className="w-full pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6 font-sans">
        {savedBanner ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl border border-house-green/35 bg-house-green/10 px-4 py-3 text-sm text-foreground"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={17} className="shrink-0 text-house-green" />
              <span className="font-semibold">{savedBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setSavedBanner(null)}
              aria-label="Dismiss confirmation"
              className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        ) : null}

        {/* ── Calm Dismissible Dossier Readiness Card (Owner Only) ─────────── */}
        {showReadinessStrip ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setHasDismissedOnboarding(true)}
              aria-label="Dismiss readiness guide"
              className="absolute top-3.5 right-3.5 z-10 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
            >
              <X size={14} />
            </button>
            <ProgressRingCard
              compact
              title="Profile Setup"
              subtitle="Finish these 3 steps so faculty and recruiters see your work."
              progress={readinessPct}
              valueText={`${completedStages}/3`}
              progressLabel="Complete"
              ringStartColor="#FF5400"
              ringEndColor={housePalette.color}
              onStageClick={(_stage, index) => {
                if (index === 0) {
                  setProfileEditorSection('identity');
                } else if (index === 1) {
                  openIntegrationsModal();
                } else if (index === 2) {
                  setShowCertificateModal(true);
                }
              }}
              stages={[
                {
                  label: '1. Specialization & bio',
                  value: hasIdentity ? 100 : 20,
                  displayValue: hasIdentity ? 'Done' : 'Todo',
                  color: hasIdentity ? 'bg-house-green' : 'bg-[#FF5400]',
                },
                {
                  label: '2. Linked platforms (GitHub / HTB / CF)',
                  value: hasLinkedAccounts ? 100 : 0,
                  displayValue: `${supportedProfileLinks.length}/5`,
                  color: hasLinkedAccounts ? 'bg-house-green' : 'bg-[#FF5400]',
                },
                {
                  label: '3. Certificates or CTF results',
                  value: hasCredentials ? 100 : 0,
                  displayValue: hasCredentials ? 'Done' : '0/1',
                  color: hasCredentials ? 'bg-house-green' : 'bg-[#FF5400]',
                },
              ]}
              footerSlot={
                <div className="flex flex-wrap items-center gap-2">
                  {!hasIdentity ? (
                    <button
                      type="button"
                      onClick={() => setProfileEditorSection('identity')}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 text-xs font-semibold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                    >
                      <Settings01Icon size={14} />
                      <span>Edit profile</span>
                    </button>
                  ) : null}
                  {!hasLinkedAccounts ? (
                    <button
                      type="button"
                      onClick={() => openIntegrationsModal()}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/80 active:scale-[0.97]"
                    >
                      <CodeIcon size={14} />
                      <span>Link platforms</span>
                    </button>
                  ) : null}
                  {!hasCredentials ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowCertificateModal(true)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/80 active:scale-[0.97]"
                      >
                        <FileCheckIcon size={14} />
                        <span>Upload certificate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAchievementModal(true)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/80 active:scale-[0.97]"
                      >
                        <TrophyIcon size={14} />
                        <span>Submit achievement</span>
                      </button>
                    </>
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

                    {profile.role !== 'TEACHER' &&
                    profile.role !== 'IAM' &&
                    formatBatchBadge({
                      yearLabel: profile.yearLabel,
                      batchLabel: profile.batchLabel,
                    }) ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#F4EFEA] tabular-nums">
                        <GraduationCap
                          size={13}
                          className="text-[#FF7A38]"
                          aria-hidden="true"
                        />
                        <span>
                          {formatBatchBadge({
                            yearLabel: profile.yearLabel,
                            batchLabel: profile.batchLabel,
                          })}
                        </span>
                      </span>
                    ) : null}

                    {anchoredCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#F4EFEA] tabular-nums">
                        <IdVerifiedIcon size={13} className="text-[#FF7A38]" />
                        {anchoredCount} on-chain {anchoredCount === 1 ? 'proof' : 'proofs'}
                      </span>
                    ) : null}

                    {isOwner ? (
                      transferStatus?.hasPending ? (
                        <span
                          title={
                            pendingTransferDate
                              ? `Submitted ${pendingTransferDate} · awaiting faculty review`
                              : 'Awaiting faculty review'
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-200"
                        >
                          <Clock size={11} />
                          {pendingTransferTarget
                            ? `Transfer to ${pendingTransferTarget.name} pending`
                            : 'Transfer pending'}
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
                      Joined{' '}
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

              {/* Right: Share Profile + Owner Edit Action */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <CopyButton
                  value={shareUrl}
                  label="Share profile"
                  copiedLabel="Copied"
                  size="sm"
                  className="border-white/25 bg-[#0B0A09]/65 text-[#F4EFEA] shadow-none backdrop-blur-sm hover-fine:hover:border-white/40 hover-fine:hover:bg-[#0B0A09]/80"
                />
                {isOwner ? (
                  <button
                    type="button"
                    onClick={() => setProfileEditorSection('identity')}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#F4EFEA] px-3.5 text-xs font-semibold text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.97]"
                  >
                    <Settings01Icon size={14} />
                    <span>Edit profile</span>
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
                    Current term standing
                  </span>
                </div>
                <p className="text-xs text-[#B5AEA7]">
                  Term points reset each semester. Certificates, achievements, and synced stats stay.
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
                        : 'House N/A'}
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
              Permanent <span className="italic text-[#C2410C] dark:text-[#FF7A38]">record</span>.
            </h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            Verified certificates, achievements, and linked platform stats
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
                      Linked platforms
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      Stats from your linked accounts
                    </p>
                  </div>
                </div>
                {isOwner ? (
                  <button
                    type="button"
                    onClick={() => openIntegrationsModal()}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-3 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary active:scale-[0.97]"
                  >
                    <Settings01Icon size={13} />
                    <span>Manage</span>
                  </button>
                ) : null}
              </div>

              {supportedProfileLinks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-7 px-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    {isOwner
                      ? 'No platforms linked yet. Link GitHub, HackTheBox, or Codeforces to show stats.'
                      : 'No linked platforms yet.'}
                  </p>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => openIntegrationsModal()}
                      className="mt-3 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#FF5400] px-4 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                    >
                      <Plus size={13} />
                      <span>Link platforms</span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {supportedProfileLinks.map((link) => {
                    const providerKey = link.provider.toUpperCase();
                    const sync = syncByProvider.get(providerKey);
                    const metrics = extractParsedMetrics(sync?.parsedStats);
                    const statusUpper = (sync?.status || '').toUpperCase();
                    const isSyncedOk =
                      statusUpper === 'SYNCED' ||
                      statusUpper === 'SUCCESS' ||
                      statusUpper === 'COMPLETED';
                    const isFailed = statusUpper === 'FAILED';
                    const lastSyncDate = sync?.lastSyncedAt
                      ? new Date(sync.lastSyncedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })
                      : null;

                    return (
                      <div
                        key={providerKey}
                        className="rounded-xl border border-border bg-secondary/30 p-3.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground">
                              {PROVIDER_ICONS[providerKey] ?? <CodeIcon size={15} />}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-foreground">
                                  {PROVIDER_NAMES[providerKey] ?? providerKey}
                                </span>
                                <span
                                  title={
                                    isSyncedOk
                                      ? 'Synced'
                                      : isFailed
                                        ? 'Sync failed'
                                        : 'Waiting for first sync'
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
                              PROVIDER_URLS[providerKey]?.(link.externalHandle) ||
                              '#'
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[11px] font-medium text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400]"
                          >
                            <span className="max-w-[110px] truncate">
                              {providerKey === 'HTB'
                                ? `#${link.externalHandle}`
                                : link.externalHandle}
                            </span>
                            <ArrowUpRight size={12} />
                          </a>
                        </div>

                        {isFailed && isOwner ? (
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-house-red/25 bg-house-red/10 px-2.5 py-1.5">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-house-red">
                              <AlertCircle size={13} className="shrink-0" />
                              <span>Sync failed</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => openIntegrationsModal(providerKey)}
                              className="inline-flex min-h-[28px] items-center rounded-md border border-house-red/30 bg-card px-2.5 text-[11px] font-semibold text-house-red transition-colors duration-150 hover-fine:hover:bg-house-red hover-fine:hover:text-white cursor-pointer"
                            >
                              Fix handle
                            </button>
                          </div>
                        ) : null}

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
                    Skills &amp; tools
                  </h3>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setProfileEditorSection('skills')}
                      aria-label="Edit skills"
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
                  <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-5 px-4 text-center space-y-2.5">
                    <p className="text-xs text-muted-foreground">
                      No skills listed yet. Pick tools from your house stack or add custom ones.
                    </p>
                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => setProfileEditorSection('skills')}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400]"
                      >
                        <Plus size={13} />
                        <span>Add skills</span>
                      </button>
                    ) : null}
                  </div>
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
                      Department badges
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {profile.badges.length}
                  </span>
                </div>
                <BadgeWallet
                  badges={profile.badges}
                  emptyMessage="No badges earned yet. Earn badges from milestones or the Redeem page."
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
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                        {isOwner ? 'Achievements' : 'Verified achievements'}
                      </h3>
                      {isOwner && pendingAchievementsCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-accent-amber/40 bg-accent-amber/14 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                          <Clock size={10} />
                          {pendingAchievementsCount} pending review
                        </span>
                      ) : null}
                      {isOwner && rejectedAchievementsCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-house-red/30 bg-house-red/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-house-red tabular-nums">
                          <AlertCircle size={10} />
                          {rejectedAchievementsCount} rejected
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {isOwner
                        ? 'CTFs, hackathons, publications, and live faculty review status'
                        : 'CTFs, hackathons, publications, and verified proofs'}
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
                    <span>Submit achievement</span>
                  </button>
                ) : null}
              </div>

              {sortedAchievements.length > 0 ? (
                <div className="space-y-3">
                  {sortedAchievements.map((ach) => {
                    const statusMeta = getSubmissionStatusMeta(ach.status);
                    const isApprovedAchievement = statusMeta.kind === 'approved';
                    return (
                      <div
                        key={ach.id}
                        className={cn(
                          'rounded-xl border p-4 space-y-2.5 transition-colors duration-150 ease-[var(--ease-out)]',
                          statusMeta.cardClass,
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-semibold text-foreground">
                                {ach.title}
                              </h4>
                              {isOwner ? (
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold',
                                    statusMeta.badgeClass,
                                  )}
                                >
                                  {statusMeta.kind === 'approved' ? (
                                    <CheckCircle2 size={10} />
                                  ) : statusMeta.kind === 'rejected' ? (
                                    <AlertCircle size={10} />
                                  ) : (
                                    <Clock size={10} />
                                  )}
                                  <span>{statusMeta.label}</span>
                                  {statusMeta.kind === 'approved' &&
                                  typeof ach.pointsAwarded === 'number' &&
                                  ach.pointsAwarded > 0 ? (
                                    <span className="tabular-nums">
                                      · +{ach.pointsAwarded} pts
                                    </span>
                                  ) : null}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-xs font-medium text-[#C2410C] dark:text-[#FF7A38]">
                              {ach.position}
                              {ach.prize ? ` · ${ach.prize}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {CATEGORY_DISPLAY_LABELS[ach.category] ?? ach.category}
                            </span>
                            {ach.eventLevel &&
                            EVENT_LEVEL_SHORT_LABELS[ach.eventLevel as EventLevel] ? (
                              <span className="rounded-md border border-house-blue/30 bg-house-blue/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-house-blue">
                                {EVENT_LEVEL_SHORT_LABELS[ach.eventLevel as EventLevel]}
                              </span>
                            ) : null}
                            {ach.cveId ? (
                              <span className="rounded-md border border-[#FF5400]/30 bg-[#FF5400]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C2410C] dark:text-[#FF7A38]">
                                {ach.cveId}
                              </span>
                            ) : null}
                            <span className="font-mono text-xs text-muted-foreground tabular-nums">
                              {new Date(ach.date).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>

                        {ach.proofUrl && /^https?:\/\//i.test(ach.proofUrl) ? (
                          <div className="pt-0.5">
                            <a
                              href={ach.proofUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#C2410C] dark:text-[#FF7A38] hover-fine:hover:underline"
                            >
                              <span>View verification proof</span>
                              <ExternalLink size={11} />
                            </a>
                          </div>
                        ) : null}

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
                                    title: `${ach.title} · Evidence ${idx + 1}`,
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

                        {/* Owner Status Guidance for Pending / Rejected Items */}
                        {isOwner && statusMeta.kind === 'pending' ? (
                          <div className="flex items-center gap-1.5 pt-2 border-t border-accent-amber/20 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                            <Clock size={12} className="shrink-0" />
                            <span>
                              Waiting for faculty review.
                              {typeof ach.suggestedPoints === 'number' && ach.suggestedPoints > 0
                                ? ` Est. +${ach.suggestedPoints} pts once approved.`
                                : ' Points will be added once approved.'}
                            </span>
                          </div>
                        ) : isOwner && statusMeta.kind === 'rejected' ? (
                          <div className="flex items-center gap-1.5 pt-2 border-t border-house-red/20 text-[11px] font-medium text-house-red">
                            <AlertCircle size={12} className="shrink-0" />
                            <span>
                              Not approved by faculty. Check your evidence and resubmit if needed.
                            </span>
                          </div>
                        ) : null}

                        {/* Credential Verification Links & Raw ID */}
                        {isApprovedAchievement ? (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
                            <Link
                              to={`/verify/${ach.id}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-house-green/30 bg-house-green/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-house-green transition-colors duration-150 hover-fine:hover:bg-house-green/20"
                            >
                              <ShieldCheckIcon size={13} />
                              <span>Verify proof</span>
                            </Link>

                            <CopyButton
                              size="sm"
                              variant="default"
                              value={ach.id}
                              label="Copy ID"
                              copiedLabel="ID copied"
                              className="h-7 px-2.5 font-mono text-[11px]"
                            />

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
                <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-7 px-4 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {isOwner
                      ? 'No achievements logged yet. Submit a CTF result, hackathon, or paper.'
                      : 'No verified achievements yet.'}
                  </p>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setShowAchievementModal(true)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#FF5400] px-4 text-xs font-semibold text-white transition-[transform,opacity] duration-150 active:scale-[0.97]"
                    >
                      <Plus size={13} />
                      <span>Submit achievement</span>
                    </button>
                  ) : null}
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
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                          Certifications &amp; licenses
                        </h3>
                        {isOwner && pendingCertsCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-accent-amber/40 bg-accent-amber/14 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                            <Clock size={10} />
                            {pendingCertsCount} pending review
                          </span>
                        ) : null}
                        {isOwner && rejectedCertsCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-house-red/30 bg-house-red/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-house-red tabular-nums">
                            <AlertCircle size={10} />
                            {rejectedCertsCount} rejected
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {isOwner
                          ? 'Uploaded certificates and live faculty approval status'
                          : 'Uploaded certificates and verification records'}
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
                      <span>Upload certificate</span>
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

                {sortedCertificates.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {sortedCertificates.map((cert) => {
                      const statusMeta = getSubmissionStatusMeta(cert.status);
                      const isApprovedCert = statusMeta.kind === 'approved';
                      const isConfirmingDelete = confirmDeleteCertId === cert.id;

                      return (
                        <div
                          key={cert.id}
                          className={cn(
                            'group flex flex-col justify-between rounded-xl border p-3.5 gap-3 transition-colors duration-150 ease-[var(--ease-out)]',
                            statusMeta.cardClass,
                          )}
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
                                aria-label={`Delete certificate ${cert.name}`}
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-house-red/10 hover-fine:hover:text-house-red cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            ) : null}
                          </div>

                          {/* Owner Status Badge & Guidance */}
                          {isOwner && !isConfirmingDelete ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold',
                                  statusMeta.badgeClass,
                                )}
                              >
                                {statusMeta.kind === 'approved' ? (
                                  <CheckCircle2 size={10} />
                                ) : statusMeta.kind === 'rejected' ? (
                                  <AlertCircle size={10} />
                                ) : (
                                  <Clock size={10} />
                                )}
                                <span>{statusMeta.label}</span>
                              </span>
                              {statusMeta.kind === 'pending' ? (
                                <span className="text-[11px] text-muted-foreground">
                                  Waiting for faculty
                                </span>
                              ) : statusMeta.kind === 'rejected' ? (
                                <span className="text-[11px] text-house-red">
                                  Delete &amp; re-upload if needed
                                </span>
                              ) : null}
                            </div>
                          ) : null}

                          {/* Inline two-step delete confirmation */}
                          {isConfirmingDelete ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-2">
                              <span className="text-[11px] font-medium text-house-red">
                                Delete certificate?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCertId(null)}
                                  className="h-8 rounded-md border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover-fine:hover:text-foreground cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={deleteCertMutation.isPending}
                                  onClick={() => deleteCertMutation.mutate(cert.id)}
                                  className="inline-flex h-8 items-center gap-1 rounded-md bg-house-red px-3 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                                >
                                  {deleteCertMutation.isPending ? (
                                    <CryptidStrobeSpinner size={11} aria-hidden />
                                  ) : null}
                                  <span>Delete</span>
                                </button>
                              </div>
                            </div>
                          ) : isApprovedCert ? (
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/70">
                              <Link
                                to={`/verify/${cert.id}`}
                                className="inline-flex items-center gap-1 rounded-full border border-house-green/30 bg-house-green/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-house-green transition-colors duration-150 hover-fine:hover:bg-house-green/20"
                              >
                                <ShieldCheckIcon size={12} />
                                <span>Verify proof</span>
                              </Link>
                              <CopyButton
                                size="sm"
                                variant="default"
                                value={cert.id}
                                label="Copy ID"
                                copiedLabel="ID copied"
                                className="h-6 px-2 font-mono text-[10px]"
                              />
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
                  <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-6 px-4 text-center space-y-2.5">
                    <p className="text-xs text-muted-foreground">
                      No certificates uploaded yet. Upload a PDF or image to earn points.
                    </p>
                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => setShowCertificateModal(true)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400]"
                      >
                        <Plus size={13} />
                        <span>Upload certificate</span>
                      </button>
                    ) : null}
                  </div>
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
                      Experience &amp; roles
                    </h3>
                  </div>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setProfileEditorSection('experience')}
                      aria-label="Edit experience"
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
                  <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-6 px-4 text-center space-y-2.5">
                    <p className="text-xs text-muted-foreground">
                      No roles added yet. Add internships, CTF teams, or lab roles.
                    </p>
                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => setProfileEditorSection('experience')}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400]"
                      >
                        <Plus size={13} />
                        <span>Add experience</span>
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}

            {/* 4. Seasonal Point Ledger (Deltas + Reason + Date) */}
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display-condensed text-xl font-bold tracking-tight text-foreground">
                    Term point history
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Point awards and redemptions this term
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
                    { value: 'ACTIVITY', label: 'Sync & perks' },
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
        <IntegrationsModal
          initialPlatform={integrationsInitialPlatform}
          onClose={() => {
            setShowIntegrationsModal(false);
            setIntegrationsInitialPlatform(undefined);
          }}
        />
      ) : null}

      {showAchievementModal ? (
        <AchievementModal
          onClose={() => setShowAchievementModal(false)}
          onSuccess={() => {
            setShowAchievementModal(false);
            triggerSavedBanner(
              'Achievement submitted. Track its live status under Achievements (Pending review).',
            );
          }}
        />
      ) : null}

      {showAvatarModal ? (
        <AvatarModal
          currentAvatar={profile.avatar}
          onClose={() => setShowAvatarModal(false)}
        />
      ) : null}

      {profileEditorSection !== null ? (
        <ProfileEditorModal
          initialData={{
            bio: profile.bio,
            workDomain: profile.workDomain,
            walletAddress: profile.walletAddress,
            skills: profile.skills || [],
            workExperiences: profile.workExperiences || [],
          }}
          house={profile.house}
          initialSection={profileEditorSection}
          onSaved={() => triggerSavedBanner('Profile updated')}
          onClose={() => setProfileEditorSection(null)}
          isOnboarding={false}
        />
      ) : null}

      {showCertificateModal ? (
        <CertificateUploadModal
          onClose={() => setShowCertificateModal(false)}
          onUploaded={(fileName) =>
            triggerSavedBanner(
              `Certificate "${fileName}" uploaded. Track its live status under Certifications (Pending review).`,
            )
          }
        />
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
