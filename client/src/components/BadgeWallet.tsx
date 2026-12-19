import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award01Icon } from '@/components/icons/huge';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';

interface UserBadgeRecord {
  id: string;
  badge: {
    id: string;
    name: string;
    description: string;
    imageUrl?: string | null;
  };
  awardedAt: string;
}

export interface DirectBadgeItem {
  id: string;
  name: string;
  description: string;
  imageUrl?: string | null;
  awardedAt?: string;
}

export interface BadgeWalletProps {
  badges?: DirectBadgeItem[];
  emptyMessage?: string;
}

export function BadgeWallet({ badges: propBadges, emptyMessage }: BadgeWalletProps = {}) {
  const { user } = useAuth();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const { data: fetchedBadges, isLoading } = useQuery({
    queryKey: ['badges', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const res = await api.get(`/badges/user/${user.id}`);
      return res.data as UserBadgeRecord[];
    },
    enabled: propBadges === undefined && !!user?.id,
  });

  const normalizedBadges: DirectBadgeItem[] =
    propBadges ??
    (fetchedBadges || []).map((entry) => ({
      id: entry.id,
      name: entry.badge.name,
      description: entry.badge.description,
      imageUrl: entry.badge.imageUrl,
      awardedAt: entry.awardedAt,
    }));

  if (propBadges === undefined && isLoading) {
    return (
      <div className="w-full py-6 text-center font-mono text-xs text-muted-foreground">
        Loading badges…
      </div>
    );
  }

  if (normalizedBadges.length === 0) {
    return (
      <div className="w-full rounded-xl border border-dashed border-border bg-secondary/30 py-6 px-4 text-center text-sm text-muted-foreground">
        {emptyMessage ?? 'No badges earned yet. Earn badges from milestones or the Redeem page.'}
      </div>
    );
  }

  return (
    <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3">
      {normalizedBadges.map((item) => {
        const showImage = Boolean(item.imageUrl) && !failedImages[item.id];
        return (
          <div
            key={item.id}
            className="group flex flex-col items-center text-center rounded-xl border border-border bg-secondary/30 p-4 transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-[#FF5400]/40 hover-fine:hover:bg-secondary/60"
          >
            <div className="mb-2.5 flex size-14 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#0B0A09] p-2 text-[#FF7A38] shadow-sm ring-1 ring-border overflow-hidden">
              {showImage ? (
                <img
                  src={item.imageUrl!}
                  alt={item.name}
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                  }
                  className="size-full object-contain"
                />
              ) : (
                <Award01Icon size={24} />
              )}
            </div>
            <div className="text-xs font-semibold leading-snug text-foreground">
              {item.name}
            </div>
            {item.description ? (
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                {item.description}
              </p>
            ) : null}
            {item.awardedAt ? (
              <span className="mt-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                {new Date(item.awardedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
