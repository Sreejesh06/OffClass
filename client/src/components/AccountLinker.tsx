import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Link2,
  Pencil,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  SiGithub,
  SiCodeforces,
  SiHackthebox,
  SiLeetcode,
  SiGeeksforgeeks,
} from 'react-icons/si';
import { api } from '../lib/api';
import { cn } from '@/lib/cn';
import {
  CryptidCipherLoader,
  CryptidStrobeSpinner,
} from '@/components/opensourceui';

type SyncState = 'NOT_LINKED' | 'SYNCING' | 'STALE' | 'FAILED' | 'UP_TO_DATE';

export interface PlatformLink {
  id: string;
  name: string;
  state: SyncState;
  externalHandle?: string;
  lastSync?: string;
  errorDetail?: string;
  requiresPublicProfile?: boolean;
}

export interface AccountLinkerProps {
  activePlatform?: string;
  initialPlatform?: string;
  onSelectPlatform?: (platformId: string) => void;
  onSyncedPlatformsChange?: (syncedIds: string[]) => void;
}

interface PlatformMeta {
  id: string;
  name: string;
  placeholder: string;
  label: string;
  helper: string;
  requiresPublicProfile?: boolean;
}

const PLATFORM_META: readonly PlatformMeta[] = [
  {
    id: 'GITHUB',
    name: 'GitHub',
    label: 'GitHub username',
    placeholder: 'e.g. octocat or https://github.com/octocat',
    helper: 'Paste your GitHub username or profile URL; we will clean it automatically.',
  },
  {
    id: 'HTB',
    name: 'HackTheBox',
    label: 'Numeric HackTheBox User ID',
    placeholder: 'e.g. 4935 or app.hackthebox.com/profile/4935',
    helper:
      'Enter your numeric HTB User ID (or paste your profile URL) and enable "Public Profile" in HTB Account Settings so stats can sync.',
    requiresPublicProfile: true,
  },
  {
    id: 'CODEFORCES',
    name: 'Codeforces',
    label: 'Codeforces handle',
    placeholder: 'e.g. tourist or codeforces.com/profile/tourist',
    helper: 'Enter your Codeforces handle or profile URL to sync contest rating, peak rank, and solved count.',
  },
  {
    id: 'LEETCODE',
    name: 'LeetCode',
    label: 'LeetCode username',
    placeholder: 'e.g. neal_wu or leetcode.com/u/neal_wu',
    helper: 'Enter your LeetCode username or paste your leetcode.com/u/<username> URL.',
  },
  {
    id: 'GFG',
    name: 'GeeksforGeeks',
    label: 'GeeksforGeeks handle',
    placeholder: 'e.g. sandeepjain or geeksforgeeks.org/user/sandeepjain',
    helper: 'Enter your GeeksforGeeks handle or profile URL to sync coding score, rank, and solved breakdown.',
  },
];

export function normalizePlatformHandle(provider: string, raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const upper = provider.toUpperCase();
  let candidate = trimmed;

  // Try extracting from pasted URL (with or without protocol)
  const looksLikeUrl =
    /^https?:\/\//i.test(candidate) ||
    /(?:github\.com|hackthebox\.com|codeforces\.com|leetcode\.com|geeksforgeeks\.org)\//i.test(
      candidate,
    );

  if (looksLikeUrl) {
    try {
      const normalizedUrl = /^https?:\/\//i.test(candidate)
        ? candidate
        : `https://${candidate}`;
      const parsed = new URL(normalizedUrl);
      const segments = parsed.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);

      if (upper === 'GITHUB' && segments.length >= 1) {
        candidate = segments[0]!;
      } else if (upper === 'HTB') {
        // Modern HTB URLs include intermediate segments such as /users/overview/4935.
        // Prefer any purely numeric segment first before falling back to keyword-adjacent segments.
        const numericSeg = [...segments].reverse().find((s) => /^\d{1,10}$/.test(s));
        if (numericSeg) {
          candidate = numericSeg;
        } else {
          const idx = segments.findIndex((s) =>
            ['profile', 'users', 'user'].includes(s.toLowerCase()),
          );
          if (idx !== -1 && segments[idx + 1]) {
            candidate = segments[idx + 1]!;
          }
        }
      } else if (upper === 'CODEFORCES') {
        const idx = segments.findIndex((s) => s.toLowerCase() === 'profile');
        candidate = idx !== -1 && segments[idx + 1] ? segments[idx + 1]! : segments[0] ?? candidate;
      } else if (upper === 'LEETCODE') {
        const idx = segments.findIndex((s) => s.toLowerCase() === 'u');
        candidate = idx !== -1 && segments[idx + 1] ? segments[idx + 1]! : segments[0] ?? candidate;
      } else if (upper === 'GFG') {
        const idx = segments.findIndex((s) =>
          ['user', 'profile'].includes(s.toLowerCase()),
        );
        candidate = idx !== -1 && segments[idx + 1] ? segments[idx + 1]! : segments[0] ?? candidate;
      }
    } catch {
      // Fall through to simple stripping
    }
  }

  candidate = candidate.replace(/^[@#]+/, '').replace(/\/+$/, '').trim();

  if (upper === 'HTB') {
    const idPrefix = /^id\s*#?\s*(\d+)$/i.exec(candidate);
    if (idPrefix?.[1]) {
      candidate = idPrefix[1];
    }
  }

  return candidate;
}

function getPlatformIcon(id: string) {
  switch (id) {
    case 'GITHUB':
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-foreground">
          <SiGithub size={17} />
        </div>
      );
    case 'CODEFORCES':
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#1F8ACB]/25 bg-[#1F8ACB]/10 text-[#1F8ACB]">
          <SiCodeforces size={17} />
        </div>
      );
    case 'HTB':
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-house-green/30 bg-house-green/12 text-house-green">
          <SiHackthebox size={17} />
        </div>
      );
    case 'LEETCODE':
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent-amber/30 bg-accent-amber/12 text-accent-amber">
          <SiLeetcode size={17} />
        </div>
      );
    case 'GFG':
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-house-green/30 bg-house-green/12 text-house-green">
          <SiGeeksforgeeks size={17} />
        </div>
      );
    default:
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-muted-foreground">
          <Link2 size={17} />
        </div>
      );
  }
}

interface RawLinkRecord {
  provider: string;
  externalHandle: string;
}

interface RawSyncRecord {
  provider: string;
  status: string;
  lastSyncedAt?: string;
  lastError?: string;
}

const fetchSyncStatus = async (): Promise<PlatformLink[]> => {
  const [linksRes, syncsRes] = await Promise.all([
    api.get('/integrations/links'),
    api.get('/integrations/sync/status'),
  ]);
  const links: RawLinkRecord[] = linksRes.data.links || [];
  const syncs: RawSyncRecord[] = syncsRes.data.syncs || [];

  return PLATFORM_META.map((p) => {
    const link = links.find((l) => l.provider === p.id);
    const sync = syncs.find((s) => s.provider === p.id);

    if (!link) {
      return {
        id: p.id,
        name: p.name,
        requiresPublicProfile: p.requiresPublicProfile,
        state: 'NOT_LINKED',
      };
    }

    const statusUpper = (sync?.status || '').toUpperCase();

    if (statusUpper === 'PENDING' || statusUpper === 'SYNCING') {
      return {
        id: p.id,
        name: p.name,
        externalHandle: link.externalHandle,
        requiresPublicProfile: p.requiresPublicProfile,
        state: 'SYNCING',
      };
    }

    if (statusUpper === 'FAILED') {
      return {
        id: p.id,
        name: p.name,
        externalHandle: link.externalHandle,
        requiresPublicProfile: p.requiresPublicProfile,
        state: 'FAILED',
        errorDetail:
          sync?.lastError ||
          'Sync failed. Check your handle and public visibility.',
      };
    }

    if (
      statusUpper === 'SYNCED' ||
      statusUpper === 'SUCCESS' ||
      statusUpper === 'COMPLETED'
    ) {
      return {
        id: p.id,
        name: p.name,
        externalHandle: link.externalHandle,
        requiresPublicProfile: p.requiresPublicProfile,
        state: 'UP_TO_DATE',
        lastSync: sync?.lastSyncedAt
          ? new Date(sync.lastSyncedAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'Recently',
      };
    }

    return {
      id: p.id,
      name: p.name,
      externalHandle: link.externalHandle,
      requiresPublicProfile: p.requiresPublicProfile,
      state: 'STALE',
      lastSync: 'Waiting for first sync',
    };
  });
};

function extractApiError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as {
      response?: { data?: { error?: string } };
      message?: string;
    };
    if (maybeAxios.response?.data?.error) return maybeAxios.response.data.error;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
}

export function AccountLinker({
  activePlatform,
  initialPlatform,
  onSelectPlatform,
  onSyncedPlatformsChange,
}: AccountLinkerProps = {}) {
  const [expandedPlatform, setExpandedPlatform] = useState<string | null>(null);
  const [confirmingUnlinkId, setConfirmingUnlinkId] = useState<string | null>(
    null,
  );
  const [handleInputs, setHandleInputs] = useState<Record<string, string>>({});
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [syncingPlatformId, setSyncingPlatformId] = useState<string | null>(
    null,
  );
  const queryClient = useQueryClient();

  const hadSyncingRef = useRef(false);
  const appliedInitialRef = useRef(false);

  const { data: platforms, isLoading, refetch } = useQuery({
    queryKey: ['platform-links'],
    queryFn: fetchSyncStatus,
    refetchOnWindowFocus: true,
    staleTime: 1000 * 60 * 5,
    refetchInterval: (query) => {
      const items = query.state.data;
      if (!items) return false;
      return items.some((p) => p.state === 'SYNCING') ? 3000 : false;
    },
  });

  useEffect(() => {
    if (!platforms || !initialPlatform || appliedInitialRef.current) return;
    const match = platforms.find(
      (p) => p.id.toUpperCase() === initialPlatform.toUpperCase(),
    );
    if (match) {
      appliedInitialRef.current = true;
      onSelectPlatform?.(match.id);
      setHandleInputs((prev) => ({
        ...prev,
        [match.id]: prev[match.id] ?? match.externalHandle ?? '',
      }));
      setExpandedPlatform(match.id);
    }
  }, [platforms, initialPlatform, onSelectPlatform]);

  useEffect(() => {
    if (!platforms) return;
    const isAnySyncing = platforms.some((p) => p.state === 'SYNCING');
    if (hadSyncingRef.current && !isAnySyncing) {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    }
    hadSyncingRef.current = isAnySyncing;
  }, [platforms, queryClient]);

  useEffect(() => {
    if (!platforms || !onSyncedPlatformsChange) return;
    const synced = platforms
      .filter((p) => p.state !== 'NOT_LINKED')
      .map((p) => p.id);
    onSyncedPlatformsChange(synced);
  }, [platforms, onSyncedPlatformsChange]);

  const linkMutation = useMutation({
    mutationFn: async ({
      platformId,
      handle,
    }: {
      platformId: string;
      handle: string;
    }) => {
      const cleaned = normalizePlatformHandle(platformId, handle);
      if (!cleaned) {
        throw new Error('Please enter a valid handle or user ID.');
      }
      if (platformId === 'HTB' && !/^\d{1,10}$/.test(cleaned)) {
        throw new Error(
          'HackTheBox requires your numeric User ID (e.g. 4935) with "Public Profile" enabled in HTB Account Settings.',
        );
      }
      await api.post('/integrations/link', {
        provider: platformId,
        externalHandle: cleaned,
      });
      try {
        await api.post(`/integrations/sync/${platformId}`);
        return { syncError: null as string | null, normalized: cleaned };
      } catch (syncErr: unknown) {
        return {
          syncError: extractApiError(
            syncErr,
            'Handle saved, but sync failed. Check your handle and public visibility, then retry.',
          ),
          normalized: cleaned,
        };
      }
    },
    onSuccess: (result, variables) => {
      setHandleInputs((prev) => ({
        ...prev,
        [variables.platformId]: result.normalized,
      }));
      if (result.syncError) {
        setInlineErrors((prev) => ({
          ...prev,
          [variables.platformId]: result.syncError!,
        }));
      } else {
        setInlineErrors((prev) => {
          const next = { ...prev };
          delete next[variables.platformId];
          return next;
        });
        setExpandedPlatform(null);
      }
      setConfirmingUnlinkId(null);
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err: unknown, variables) => {
      const msg = extractApiError(
        err,
        'Could not link account. Check the handle and try again.',
      );
      setInlineErrors((prev) => ({ ...prev, [variables.platformId]: msg }));
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (platformId: string) => {
      setSyncingPlatformId(platformId);
      await api.post(`/integrations/sync/${platformId}`);
    },
    onSuccess: (_data, platformId) => {
      setSyncingPlatformId(null);
      setInlineErrors((prev) => {
        const next = { ...prev };
        delete next[platformId];
        return next;
      });
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err: unknown, platformId) => {
      setSyncingPlatformId(null);
      const msg = extractApiError(
        err,
        'Could not start sync. Wait a moment and try again.',
      );
      setInlineErrors((prev) => ({ ...prev, [platformId]: msg }));
      void refetch();
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: async (platformId: string) => {
      await api.delete(`/integrations/link/${platformId}`);
    },
    onSuccess: (_data, platformId) => {
      setHandleInputs((prev) => {
        const next = { ...prev };
        delete next[platformId];
        return next;
      });
      setInlineErrors((prev) => {
        const next = { ...prev };
        delete next[platformId];
        return next;
      });
      setConfirmingUnlinkId(null);
      setExpandedPlatform(null);
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err: unknown, platformId) => {
      const msg = extractApiError(
        err,
        'Could not unlink account. Refresh and try again.',
      );
      setInlineErrors((prev) => ({ ...prev, [platformId]: msg }));
      setConfirmingUnlinkId(null);
    },
  });

  const openEditor = (platform: PlatformLink) => {
    onSelectPlatform?.(platform.id);
    setConfirmingUnlinkId(null);
    setInlineErrors((prev) => {
      const next = { ...prev };
      delete next[platform.id];
      return next;
    });
    setHandleInputs((prev) => ({
      ...prev,
      [platform.id]: prev[platform.id] ?? platform.externalHandle ?? '',
    }));
    setExpandedPlatform((curr) => (curr === platform.id ? null : platform.id));
  };

  const handleFormSubmit = (e: FormEvent, platformId: string) => {
    e.preventDefault();
    const rawValue = handleInputs[platformId] ?? '';
    linkMutation.mutate({ platformId, handle: rawValue });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <CryptidCipherLoader
          size="sm"
          label="Platform sync"
          phrases={['Loading linked platforms…']}
        />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-2.5">
      {platforms?.map((platform) => {
        const meta =
          PLATFORM_META.find((m) => m.id === platform.id) ?? PLATFORM_META[0]!;
        const isExpanded = expandedPlatform === platform.id;
        const isConfirmingUnlink = confirmingUnlinkId === platform.id;
        const isHighlighted =
          activePlatform?.toUpperCase() === platform.id.toUpperCase();
        const isSavingThis =
          linkMutation.isPending &&
          linkMutation.variables?.platformId === platform.id;
        const isSyncingThis =
          platform.state === 'SYNCING' || syncingPlatformId === platform.id;
        const errorMessage =
          inlineErrors[platform.id] ||
          (platform.state === 'FAILED' ? platform.errorDetail : undefined);

        const rawInput = handleInputs[platform.id] ?? '';
        const normalizedPreview = normalizePlatformHandle(
          platform.id,
          rawInput,
        );
        const showNormalizedPreview =
          Boolean(rawInput.trim()) &&
          Boolean(normalizedPreview) &&
          normalizedPreview !== rawInput.trim();

        const inputId = `platform-handle-${platform.id.toLowerCase()}`;

        return (
          <div
            key={platform.id}
            onClick={() => onSelectPlatform?.(platform.id)}
            className={cn(
              'rounded-2xl border bg-card p-3.5 transition-[border-color,background-color] duration-150 ease-[var(--ease-out)]',
              platform.state === 'FAILED'
                ? 'border-house-red/35 bg-house-red/[0.03]'
                : isHighlighted || isExpanded
                  ? 'border-[#FF5400]/55'
                  : 'border-border hover-fine:hover:border-foreground/20',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {getPlatformIcon(platform.id)}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {platform.name}
                    </span>
                    {platform.externalHandle ? (
                      <span className="rounded-md border border-border bg-secondary/70 px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground tabular-nums">
                        {platform.id === 'HTB'
                          ? `ID #${platform.externalHandle}`
                          : `@${platform.externalHandle}`}
                      </span>
                    ) : null}
                  </div>

                  {/* Status subline */}
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    {isSyncingThis ? (
                      <>
                        <CryptidStrobeSpinner
                          size={13}
                          className="text-[#FF5400]"
                          aria-hidden
                        />
                        <span className="text-[#FF5400] font-medium">
                          Syncing stats…
                        </span>
                      </>
                    ) : platform.state === 'UP_TO_DATE' ? (
                      <>
                        <CheckCircle2
                          size={13}
                          className="text-house-green shrink-0"
                        />
                        <span className="font-mono text-[11px] tabular-nums">
                          Synced {platform.lastSync}
                        </span>
                      </>
                    ) : platform.state === 'STALE' ? (
                      <>
                        <Clock
                          size={13}
                          className="text-accent-amber shrink-0"
                        />
                        <span className="font-mono text-[11px] tabular-nums">
                          {platform.lastSync}
                        </span>
                      </>
                    ) : platform.state === 'FAILED' ? (
                      <>
                        <AlertCircle
                          size={13}
                          className="text-house-red shrink-0"
                        />
                        <span className="text-house-red">Sync failed</span>
                      </>
                    ) : (
                      <span>Not linked yet</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right-side actions */}
              <div
                className="flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                {platform.state !== 'NOT_LINKED' && (
                  <button
                    type="button"
                    onClick={() => syncMutation.mutate(platform.id)}
                    disabled={isSyncingThis || syncMutation.isPending}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-3 text-xs font-semibold text-foreground transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSyncingThis ? (
                      <CryptidStrobeSpinner
                        size={12}
                        className="text-[#FF5400]"
                        aria-hidden
                      />
                    ) : (
                      <RefreshCw size={12} />
                    )}
                    <span>{platform.state === 'FAILED' ? 'Retry' : 'Sync'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openEditor(platform)}
                  className={cn(
                    'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]',
                    isExpanded
                      ? 'border border-border bg-secondary text-foreground'
                      : platform.state === 'NOT_LINKED'
                        ? 'bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] hover-fine:hover:opacity-90'
                        : 'border border-border bg-card text-muted-foreground hover-fine:hover:text-foreground hover-fine:hover:bg-secondary/50',
                  )}
                >
                  {isExpanded ? (
                    <>
                      <X size={13} />
                      <span>Close</span>
                    </>
                  ) : platform.state === 'NOT_LINKED' ? (
                    <>
                      <Link2 size={13} />
                      <span>Link</span>
                    </>
                  ) : (
                    <>
                      <Pencil size={12} />
                      <span>Update</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Inline error banner */}
            {errorMessage && !isExpanded ? (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-house-red/25 bg-house-red/10 px-3 py-2 text-xs text-house-red">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditor(platform);
                  }}
                  className="inline-flex min-h-[32px] shrink-0 items-center rounded-lg border border-house-red/30 bg-card px-2.5 text-xs font-semibold text-house-red transition-colors duration-150 hover-fine:hover:bg-house-red hover-fine:hover:text-white cursor-pointer"
                >
                  Edit handle
                </button>
              </div>
            ) : null}

            {/* Inline Expandable Handle Form */}
            {isExpanded ? (
              <form
                onSubmit={(e) => handleFormSubmit(e, platform.id)}
                onClick={(e) => e.stopPropagation()}
                className="mt-3 border-t border-border pt-3 space-y-2.5"
              >
                <div
                  className={cn(
                    'rounded-xl border px-3 py-2 text-xs leading-relaxed',
                    meta.requiresPublicProfile
                      ? 'border-[#FF5400]/30 bg-[#FF5400]/[0.07] text-foreground'
                      : 'border-border bg-secondary/45 text-muted-foreground',
                  )}
                >
                  {meta.helper}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={inputId}
                    className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {meta.label}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id={inputId}
                      type="text"
                      autoFocus
                      value={rawInput}
                      onChange={(e) => {
                        setHandleInputs((prev) => ({
                          ...prev,
                          [platform.id]: e.target.value,
                        }));
                        if (inlineErrors[platform.id]) {
                          setInlineErrors((prev) => {
                            const next = { ...prev };
                            delete next[platform.id];
                            return next;
                          });
                        }
                      }}
                      placeholder={meta.placeholder}
                      aria-invalid={Boolean(inlineErrors[platform.id]) || undefined}
                      className="h-9 flex-1 rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20"
                    />
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {platform.state !== 'NOT_LINKED' && !isConfirmingUnlink ? (
                        <button
                          type="button"
                          onClick={() => setConfirmingUnlinkId(platform.id)}
                          disabled={isSavingThis || unlinkMutation.isPending}
                          className="h-9 rounded-xl border border-house-red/30 bg-house-red/10 px-3 text-xs font-semibold text-house-red transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-house-red hover-fine:hover:text-white disabled:opacity-50 cursor-pointer"
                        >
                          Unlink
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingUnlinkId(null);
                          setExpandedPlatform(null);
                        }}
                        disabled={isSavingThis}
                        className="h-9 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingThis || !normalizedPreview}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FF5400] px-4 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        {isSavingThis ? (
                          <CryptidStrobeSpinner size={13} aria-hidden />
                        ) : null}
                        <span>
                          {isSavingThis ? 'Linking & syncing…' : 'Save & sync'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {showNormalizedPreview ? (
                    <p className="text-[11px] text-muted-foreground">
                      Will link as:{' '}
                      <strong className="font-mono font-semibold text-foreground">
                        {platform.id === 'HTB'
                          ? `ID #${normalizedPreview}`
                          : `@${normalizedPreview}`}
                      </strong>
                    </p>
                  ) : null}
                </div>

                {/* Inline 2-step Unlink Confirmation */}
                {isConfirmingUnlink ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-house-red/30 bg-house-red/10 px-3 py-2 text-xs">
                    <span className="font-medium text-house-red">
                      Unlink {platform.name}? Synced stats will be removed from your profile.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmingUnlinkId(null)}
                        disabled={unlinkMutation.isPending}
                        className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover-fine:hover:text-foreground cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => unlinkMutation.mutate(platform.id)}
                        disabled={unlinkMutation.isPending}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-house-red px-3 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                      >
                        {unlinkMutation.isPending ? (
                          <CryptidStrobeSpinner size={12} aria-hidden />
                        ) : null}
                        <span>Confirm unlink</span>
                      </button>
                    </div>
                  </div>
                ) : null}

                {inlineErrors[platform.id] ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-house-red/25 bg-house-red/10 px-3 py-2 text-xs text-house-red"
                  >
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    <span>{inlineErrors[platform.id]}</span>
                  </div>
                ) : null}
              </form>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
