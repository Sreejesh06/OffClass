import { useEffect, useState, type FormEvent } from 'react';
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
  SiTryhackme,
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
    placeholder: 'e.g. octocat',
    helper: 'Enter your public GitHub handle without "@" or https://github.com/.',
  },
  {
    id: 'HTB',
    name: 'HackTheBox',
    label: 'Numeric HackTheBox User ID',
    placeholder: 'e.g. 142512',
    helper:
      'Open your HTB profile URL (app.hackthebox.com/users/142512) and copy the numeric ID. Set Profile Visibility to Public in HTB Account Settings.',
    requiresPublicProfile: true,
  },
  {
    id: 'CODEFORCES',
    name: 'Codeforces',
    label: 'Codeforces handle',
    placeholder: 'e.g. tourist',
    helper: 'Enter your exact Codeforces handle to sync contest rating and rated solves.',
  },
  {
    id: 'THM',
    name: 'TryHackMe',
    label: 'TryHackMe username',
    placeholder: 'e.g. cyberwolf',
    helper: 'Enter the username from your public profile URL (tryhackme.com/p/<username>).',
  },
  {
    id: 'LEETCODE',
    name: 'LeetCode',
    label: 'LeetCode username',
    placeholder: 'e.g. neal_wu',
    helper: 'Enter your LeetCode username from leetcode.com/u/<username>.',
  },
  {
    id: 'GFG',
    name: 'GeeksforGeeks',
    label: 'GeeksforGeeks handle',
    placeholder: 'e.g. sandeepjain',
    helper: 'Enter your GeeksforGeeks profile handle to sync coding score and problem count.',
  },
];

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
    case 'THM':
      return (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-foreground">
          <SiTryhackme size={17} />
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

    if (sync?.status === 'PENDING' || sync?.status === 'SYNCING') {
      return {
        id: p.id,
        name: p.name,
        externalHandle: link.externalHandle,
        requiresPublicProfile: p.requiresPublicProfile,
        state: 'SYNCING',
      };
    }

    if (sync?.status === 'FAILED') {
      return {
        id: p.id,
        name: p.name,
        externalHandle: link.externalHandle,
        requiresPublicProfile: p.requiresPublicProfile,
        state: 'FAILED',
        errorDetail: sync.lastError || 'Sync failed. Verify handle and public visibility.',
      };
    }

    if (
      (sync?.status === 'SYNCED' || sync?.status === 'COMPLETED') &&
      sync.lastSyncedAt
    ) {
      return {
        id: p.id,
        name: p.name,
        externalHandle: link.externalHandle,
        requiresPublicProfile: p.requiresPublicProfile,
        state: 'UP_TO_DATE',
        lastSync: new Date(sync.lastSyncedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    }

    return {
      id: p.id,
      name: p.name,
      externalHandle: link.externalHandle,
      requiresPublicProfile: p.requiresPublicProfile,
      state: 'STALE',
      lastSync: 'Pending initial run',
    };
  });
};

function extractApiError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { error?: string } }; message?: string };
    if (maybeAxios.response?.data?.error) return maybeAxios.response.data.error;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
}

export function AccountLinker({
  activePlatform,
  onSelectPlatform,
  onSyncedPlatformsChange,
}: AccountLinkerProps = {}) {
  const [expandedPlatform, setExpandedPlatform] = useState<string | null>(null);
  const [handleInputs, setHandleInputs] = useState<Record<string, string>>({});
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [syncingPlatformId, setSyncingPlatformId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: platforms, isLoading, refetch } = useQuery({
    queryKey: ['platform-links'],
    queryFn: fetchSyncStatus,
    refetchOnWindowFocus: true,
    staleTime: 1000 * 60 * 5,
  });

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
      const cleaned = handle.trim();
      if (!cleaned) {
        throw new Error('Please enter a valid handle or user ID.');
      }
      if (platformId === 'HTB' && !/^\d+$/.test(cleaned)) {
        throw new Error(
          'HackTheBox requires your numeric User ID (e.g. 142512 from app.hackthebox.com/users/142512).',
        );
      }
      await api.post('/integrations/link', {
        provider: platformId,
        externalHandle: cleaned,
      });
      await api.post(`/integrations/sync/${platformId}`);
    },
    onSuccess: (_data, variables) => {
      setInlineErrors((prev) => {
        const next = { ...prev };
        delete next[variables.platformId];
        return next;
      });
      setExpandedPlatform(null);
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err: unknown, variables) => {
      const msg = extractApiError(err, 'Failed to link account. Check the handle and try again.');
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
      const msg = extractApiError(err, 'Failed to trigger sync. Please retry shortly.');
      setInlineErrors((prev) => ({ ...prev, [platformId]: msg }));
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
      setExpandedPlatform(null);
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err: unknown, platformId) => {
      const msg = extractApiError(err, 'Failed to unlink account.');
      setInlineErrors((prev) => ({ ...prev, [platformId]: msg }));
    },
  });

  const openEditor = (platform: PlatformLink) => {
    onSelectPlatform?.(platform.id);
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
          label="Telemetry"
          phrases={[
            'Loading platform telemetry connectors…',
            'Checking verified sync status…',
          ]}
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
        const isHighlighted =
          activePlatform?.toUpperCase() === platform.id.toUpperCase();
        const isSavingThis =
          linkMutation.isPending &&
          linkMutation.variables?.platformId === platform.id;
        const isSyncingThis =
          platform.state === 'SYNCING' || syncingPlatformId === platform.id;
        const errorMessage = inlineErrors[platform.id] || (platform.state === 'FAILED' ? platform.errorDetail : undefined);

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
                        <CryptidStrobeSpinner size={13} className="text-[#FF5400]" aria-hidden />
                        <span className="text-[#FF5400] font-medium">Syncing telemetry…</span>
                      </>
                    ) : platform.state === 'UP_TO_DATE' ? (
                      <>
                        <CheckCircle2 size={13} className="text-house-green shrink-0" />
                        <span className="font-mono text-[11px] tabular-nums">
                          Synced {platform.lastSync}
                        </span>
                      </>
                    ) : platform.state === 'STALE' ? (
                      <>
                        <Clock size={13} className="text-accent-amber shrink-0" />
                        <span className="font-mono text-[11px] tabular-nums">
                          {platform.lastSync}
                        </span>
                      </>
                    ) : platform.state === 'FAILED' ? (
                      <>
                        <AlertCircle size={13} className="text-house-red shrink-0" />
                        <span className="text-house-red">
                          Sync attention required
                        </span>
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
                      <CryptidStrobeSpinner size={12} className="text-[#FF5400]" aria-hidden />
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

            {/* Inline error banner (no window.alert!) */}
            {errorMessage && !isExpanded ? (
              <div className="mt-2.5 flex items-start justify-between gap-2 rounded-xl border border-house-red/25 bg-house-red/10 px-3 py-2 text-xs text-house-red">
                <div className="flex items-start gap-2">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditor(platform);
                  }}
                  className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Edit handle
                </button>
              </div>
            ) : null}

            {/* Inline Expandable Handle Form (replaces window.prompt!) */}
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
                  <span className="font-semibold text-foreground">{meta.label}: </span>
                  {meta.helper}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={handleInputs[platform.id] ?? ''}
                    onChange={(e) =>
                      setHandleInputs((prev) => ({
                        ...prev,
                        [platform.id]: e.target.value,
                      }))
                    }
                    placeholder={meta.placeholder}
                    aria-label={meta.label}
                    className="h-9 flex-1 rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    {platform.state !== 'NOT_LINKED' ? (
                      <button
                        type="button"
                        onClick={() => unlinkMutation.mutate(platform.id)}
                        disabled={isSavingThis || unlinkMutation.isPending}
                        className="h-9 rounded-xl border border-house-red/30 bg-house-red/10 px-3 text-xs font-semibold text-house-red transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-house-red hover-fine:hover:text-white disabled:opacity-50 cursor-pointer"
                      >
                        Unlink
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setExpandedPlatform(null)}
                      disabled={isSavingThis}
                      className="h-9 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingThis || !(handleInputs[platform.id] ?? '').trim()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FF5400] px-4 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingThis ? (
                        <CryptidStrobeSpinner size={13} aria-hidden />
                      ) : null}
                      <span>{isSavingThis ? 'Linking & syncing…' : 'Save & sync'}</span>
                    </button>
                  </div>
                </div>

                {inlineErrors[platform.id] ? (
                  <div className="flex items-start gap-2 rounded-xl border border-house-red/25 bg-house-red/10 px-3 py-2 text-xs text-house-red">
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
