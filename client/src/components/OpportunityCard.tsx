import { useState, type MouseEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { CopyButton } from '@/components/opensourceui';
import { TrophyIcon } from '@/components/icons/huge';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import type { OpportunityType, House } from 'shared';
import { InterestedStudentsModal } from './InterestedStudentsModal';
import { cn } from '../lib/utils';

export interface OpportunityCardProps {
  opportunity: {
    id: string;
    title: string;
    description: string;
    externalUrl: string;
    image?: string | null;
    type: OpportunityType;
    targetHouses: House[];
    deadline: string | null;
    createdAt: string;
    _count: { bookmarks: number };
    postedById?: string;
    postedBy?: {
      name: string;
      avatar: string | null;
      house: House;
      role: string;
    };
  };
  isBookmarked: boolean;
  isLookingForTeammate: boolean;
  userRole: 'STUDENT' | 'TEACHER' | 'ADMIN';
  onSubmitProof?: () => void;
}

const TYPE_STYLES: Record<OpportunityType, { label: string; className: string }> = {
  BUG_BOUNTY: {
    label: 'Bug bounty',
    className:
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  CTF: {
    label: 'CTF',
    className:
      'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  HACKATHON: {
    label: 'Hackathon',
    className:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  INTERNSHIP: {
    label: 'Internship',
    className:
      'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  WORKSHOP: {
    label: 'Workshop',
    className:
      'border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300',
  },
  CERT_DISCOUNT: {
    label: 'Cert discount',
    className: 'border-border bg-secondary text-foreground',
  },
  OTHER: {
    label: 'Dispatch',
    className: 'border-border bg-secondary text-muted-foreground',
  },
};

const HOUSE_PILL_STYLES: Record<House, { dot: string; className: string }> = {
  RED: {
    dot: 'var(--house-red)',
    className:
      'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  BLUE: {
    dot: 'var(--house-blue)',
    className:
      'border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  GREEN: {
    dot: 'var(--house-green)',
    className:
      'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  PURPLE: {
    dot: 'var(--house-purple)',
    className:
      'border-purple-500/25 bg-purple-500/10 text-purple-700 dark:text-purple-300',
  },
};

export function OpportunityCard({
  opportunity,
  isBookmarked,
  isLookingForTeammate,
  userRole,
  onSubmitProof,
}: OpportunityCardProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showInterested, setShowInterested] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [referenceNow] = useState(() => Date.now());

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await api.delete(`/opportunities/${opportunity.id}`);
    },
    onSuccess: () => {
      setConfirmingDelete(false);
      void queryClient.invalidateQueries({ queryKey: ['opportunities'] });
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: async (payload: { lookingForTeammate?: boolean }) => {
      const res = await api.post(
        `/opportunities/${opportunity.id}/bookmark`,
        payload,
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      void queryClient.invalidateQueries({
        queryKey: ['opportunities', 'bookmarks'],
      });
    },
  });

  const handleBookmarkClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    bookmarkMutation.mutate({ lookingForTeammate: isLookingForTeammate });
  };

  const handleFindTeamClick = () => {
    if (isLookingForTeammate) {
      bookmarkMutation.mutate({});
    } else {
      bookmarkMutation.mutate({ lookingForTeammate: true });
    }
  };

  const daysUntilDeadline = opportunity.deadline
    ? Math.ceil(
        (new Date(opportunity.deadline).getTime() - referenceNow) /
          (1000 * 60 * 60 * 24),
      )
    : null;

  const isUrgent =
    daysUntilDeadline !== null && daysUntilDeadline <= 3 && daysUntilDeadline >= 0;
  const isClosed = daysUntilDeadline !== null && daysUntilDeadline < 0;

  const createdDate = new Date(opportunity.createdAt).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric' },
  );

  let domain = 'external link';
  try {
    domain = new URL(opportunity.externalUrl).hostname.replace(/^www\./, '');
  } catch {
    domain = 'external link';
  }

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

  const canDelete =
    user?.id === opportunity.postedById || user?.role === 'ADMIN';
  const typeStyle = TYPE_STYLES[opportunity.type] ?? TYPE_STYLES.OTHER;
  const interestedCount = opportunity._count?.bookmarks ?? 0;

  return (
    <>
      <article className="group relative flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-5 text-card-foreground gap-4 transition-[transform,border-color,box-shadow] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-foreground/25">
        <div className="flex flex-col gap-3.5">
          {/* Author & Top Utility Actions */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={getAvatarUrl(
                  opportunity.postedBy?.avatar,
                  opportunity.postedBy?.name || 'Faculty',
                )}
                alt={opportunity.postedBy?.name || 'Faculty'}
                className="size-9 shrink-0 rounded-full border border-border bg-secondary object-cover"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="truncate font-semibold text-foreground">
                    {opportunity.postedBy?.name || 'Faculty'}
                  </span>
                  {opportunity.postedBy?.role === 'ADMIN' ? (
                    <CheckCircle2 size={13} className="shrink-0 text-[#FF5400]" />
                  ) : null}
                  <span className="text-muted-foreground">·</span>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {createdDate}
                  </span>
                </div>

                {opportunity.postedBy?.role !== 'ADMIN' &&
                opportunity.postedBy?.house ? (
                  <span
                    className={cn(
                      'mt-0.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.2 font-mono text-[10px] font-semibold uppercase tracking-wider',
                      HOUSE_PILL_STYLES[opportunity.postedBy.house]?.className,
                    )}
                  >
                    {opportunity.postedBy.house}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <CopyButton
                value={opportunity.externalUrl}
                label="Copy URL"
                copiedLabel="Copied"
                iconOnly
                size="sm"
                variant="ghost"
              />

              {canDelete && !confirmingDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={deleteMutation.isPending}
                  aria-label="Delete opportunity"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-rose-500/10 hover-fine:hover:text-rose-500"
                >
                  <Trash2 size={15} />
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleBookmarkClick}
                disabled={bookmarkMutation.isPending}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Save opportunity'}
                className={cn(
                  'inline-flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-150',
                  isBookmarked
                    ? 'bg-[#FF5400]/12 text-[#FF5400]'
                    : 'text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground',
                )}
              >
                <Bookmark
                  fill={isBookmarked ? 'currentColor' : 'none'}
                  size={16}
                />
              </button>
            </div>
          </div>

          {/* Inline Delete Confirmation (replaces window.confirm!) */}
          {confirmingDelete ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs">
              <span className="font-medium text-rose-700 dark:text-rose-300">
                Delete this opportunity post?
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-muted-foreground cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate()}
                  className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {deleteMutation.isPending ? 'Deleting…' : 'Confirm'}
                </button>
              </div>
            </div>
          ) : null}

          {/* Badges: Type + Target Houses + Urgent Deadline */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider',
                typeStyle.className,
              )}
            >
              {typeStyle.label}
            </span>

            {opportunity.targetHouses.length < 4
              ? opportunity.targetHouses.map((h) => {
                  const hStyle = HOUSE_PILL_STYLES[h];
                  return (
                    <span
                      key={h}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider',
                        hStyle.className,
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: hStyle.dot }}
                      />
                      {h}
                    </span>
                  );
                })
              : null}

            {opportunity.deadline ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
                  isUrgent
                    ? 'border-[#FF5400]/40 bg-[#FF5400]/12 text-[#FF5400]'
                    : isClosed
                      ? 'border-border bg-secondary/50 text-muted-foreground'
                      : 'border-border bg-secondary/70 text-foreground',
                )}
              >
                <Calendar size={11} />
                {isClosed
                  ? 'Closed'
                  : daysUntilDeadline === 0
                    ? 'Due today'
                    : `${daysUntilDeadline}d left`}
              </span>
            ) : null}
          </div>

          {/* Headline & Copy */}
          <div className="space-y-1.5">
            <h3 className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground leading-tight">
              {opportunity.title}
            </h3>
            <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
              {opportunity.description}
            </p>
          </div>

          {/* External Link Card */}
          <a
            href={opportunity.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group/link flex flex-col overflow-hidden rounded-xl border border-border bg-secondary/30 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/45 hover-fine:hover:bg-secondary/60"
          >
            {opportunity.image ? (
              <div className="h-32 w-full overflow-hidden border-b border-border bg-secondary">
                <img
                  src={opportunity.image}
                  alt={opportunity.title}
                  className="size-full object-cover transition-transform duration-200 ease-[var(--ease-out)] hover-fine:group-hover/link:scale-[1.03]"
                />
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block truncate font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {domain}
                </span>
                <span className="block truncate text-xs font-semibold text-foreground">
                  Open official brief &amp; registration
                </span>
              </div>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors duration-150 hover-fine:group-hover/link:border-[#FF5400] hover-fine:group-hover/link:bg-[#FF5400] hover-fine:group-hover/link:text-white">
                {opportunity.image ? (
                  <ArrowUpRight size={13} />
                ) : (
                  <ExternalLink size={13} />
                )}
              </span>
            </div>
          </a>
        </div>

        {/* Footer: Elevated Squad Matchmaking + Submit Proof */}
        <div className="pt-3 border-t border-border flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInterested(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/55 px-3 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary active:scale-[0.97]"
            >
              <Users size={13} className="text-muted-foreground" />
              <span className="font-mono tabular-nums">{interestedCount}</span>
              <span>Interested</span>
            </button>

            {userRole === 'STUDENT' ? (
              <button
                type="button"
                onClick={handleFindTeamClick}
                disabled={bookmarkMutation.isPending}
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]',
                  isLookingForTeammate
                    ? 'border-[#FF5400]/45 bg-[#FF5400]/12 text-[#FF5400]'
                    : 'border-border bg-card text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground',
                )}
              >
                <UserPlus size={13} />
                <span>
                  {isLookingForTeammate ? 'Looking for team' : 'Find team'}
                </span>
              </button>
            ) : null}
          </div>

          {userRole === 'STUDENT' && onSubmitProof ? (
            <button
              type="button"
              onClick={onSubmitProof}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-4 text-xs font-semibold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.97]"
            >
              <TrophyIcon size={14} className="text-[#FF5400]" />
              <span>Completed? Log proof</span>
            </button>
          ) : null}
        </div>
      </article>

      {showInterested ? (
        <InterestedStudentsModal
          opportunityId={opportunity.id}
          opportunityTitle={opportunity.title}
          onClose={() => setShowInterested(false)}
        />
      ) : null}
    </>
  );
}
