import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './ui/dialog';
import { CopyButton } from '@/components/opensourceui';
import { UserGroupIcon } from '@/components/icons/huge';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import type { House } from 'shared';
import { cn } from '../lib/utils';

export interface InterestedStudentsModalProps {
  opportunityId: string;
  opportunityTitle: string;
  onClose: () => void;
}

interface InterestedStudent {
  id: string;
  user: {
    id: string;
    name: string;
    house: House;
    avatar: string | null;
    email: string;
  };
  lookingForTeammate: boolean;
  createdAt: string;
}

const HOUSE_BADGES: Record<House, string> = {
  RED: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  BLUE: 'border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  GREEN:
    'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  PURPLE:
    'border-purple-500/25 bg-purple-500/10 text-purple-700 dark:text-purple-300',
};

export function InterestedStudentsModal({
  opportunityId,
  opportunityTitle,
  onClose,
}: InterestedStudentsModalProps) {
  const { user } = useAuth();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['opportunities', opportunityId, 'interested'],
    queryFn: async () => {
      const res = await api.get(`/opportunities/${opportunityId}/interested`);
      return (res.data.interested || []) as InterestedStudent[];
    },
  });

  const isStaffViewer = user?.role !== 'STUDENT';
  const allEmails = (data ?? [])
    .map((item) => item.user.email)
    .filter(Boolean)
    .join(', ');

  const getAvatarUrl = (
    avatarStr: string | null | undefined,
    fallbackName: string,
  ) => {
    if (avatarStr?.startsWith('http')) return avatarStr;
    const seed = avatarStr || fallbackName;
    if (seed.startsWith('data:image')) return seed;
    return `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(
      seed,
    )}&backgroundColor=transparent`;
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[82vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        <DialogHeader className="px-6 py-4 pr-12 border-b border-border bg-card shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
                <UserGroupIcon size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                    {user?.role === 'STUDENT'
                      ? 'Find Teammates'
                      : 'Interested Students'}
                  </DialogTitle>
                  {data ? (
                    <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground tabular-nums">
                      {data.length}
                    </span>
                  ) : null}
                </div>
                <DialogDescription className="truncate text-xs text-muted-foreground mt-0.5">
                  {opportunityTitle}
                </DialogDescription>
              </div>
            </div>

            {isStaffViewer && data && data.length > 0 && allEmails ? (
              <CopyButton
                value={allEmails}
                label="Copy all emails"
                copiedLabel="Copied emails"
                size="sm"
                className="shrink-0"
              />
            ) : null}
          </div>
        </DialogHeader>

        <div className="p-5 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="py-10 text-center font-mono text-xs text-muted-foreground">
              Loading students…
            </div>
          ) : isError ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-xl border border-house-red/30 bg-house-red/10 py-8 px-4 text-center text-xs font-medium text-house-red"
            >
              <span>Could not load interested students.</span>
              <button
                type="button"
                onClick={() => void refetch()}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-house-red/35 bg-card px-3.5 text-xs font-semibold text-foreground hover-fine:hover:bg-secondary"
              >
                <RefreshCw size={12} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : !data || data.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-secondary/25 py-10 px-4 text-center text-sm text-muted-foreground">
              {user?.role === 'STUDENT'
                ? 'No students are looking for a team yet. Click "Find team" on the card to be first.'
                : 'No students have saved this opportunity yet.'}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {data.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/40 hover-fine:hover:bg-secondary/55"
                >
                  <Link
                    to={`/profile/${item.user.id}`}
                    onClick={onClose}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <img
                      src={getAvatarUrl(item.user.avatar, item.user.name)}
                      alt={item.user.name}
                      className="size-10 shrink-0 rounded-full border border-border bg-card object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {item.user.name}
                        </span>
                        <ArrowUpRight
                          size={13}
                          className="shrink-0 text-muted-foreground"
                        />
                      </div>
                      <div className="truncate font-mono text-[11px] text-muted-foreground">
                        {item.user.email}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.2 font-mono text-[10px] font-semibold uppercase tracking-wider',
                            HOUSE_BADGES[item.user.house],
                          )}
                        >
                          {item.user.house}
                        </span>
                        {item.lookingForTeammate ? (
                          <span className="rounded-full border border-[#FF5400]/30 bg-[#FF5400]/10 px-2 py-0.2 font-mono text-[10px] font-semibold text-[#FF5400]">
                            Looking for team
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </Link>

                  <CopyButton
                    value={item.user.email}
                    label="Copy email"
                    copiedLabel="Copied"
                    size="sm"
                    className="shrink-0"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
