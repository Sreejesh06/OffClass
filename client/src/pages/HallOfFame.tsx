import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  AnnotatedText,
  CryptidCipherLoader,
  CryptidStrobeSpinner,
  SegmentedToggleButton,
  Two26ActionPill,
  Two26StickerPill,
} from '@/components/opensourceui';
import {
  Add01Icon,
  ArrowUpRight01Icon,
  Award01Icon,
  SparklesIcon,
  TrophyIcon,
  UserGroupIcon,
} from '@/components/icons/huge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface TaggedStudent {
  id: string;
  name: string;
  avatar?: string | null;
  house?: string;
}

interface SpotlightLink {
  label: string;
  url: string;
}

interface SpotlightAuthor {
  id?: string;
  name: string;
}

interface SpotlightItem {
  id: string;
  title: string;
  description: string;
  image?: string | null;
  cashPrize?: string | null;
  department?: string | null;
  year?: string | null;
  links?: SpotlightLink[];
  taggedStudents?: TaggedStudent[];
  author?: SpotlightAuthor;
  createdAt: string;
}

function formatSpotlightDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function HallOfFame() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [selectedSpotlight, setSelectedSpotlight] =
    useState<SpotlightItem | null>(null);

  // Preserved GET /spotlights query (settles immediately on offline/502 instead of infinite retry)
  const { data, isLoading, isError } = useQuery<SpotlightItem[]>({
    queryKey: ['spotlights'],
    queryFn: async () => {
      const res = await api.get('/spotlights');
      return res.data.spotlights || [];
    },
    retry: false,
  });

  // Preserved GET /spotlights/students warm cache for faculty/admin
  useQuery({
    queryKey: ['students-for-tagging'],
    queryFn: async () => {
      const res = await api.get('/spotlights/students');
      return res.data.students || [];
    },
    enabled: user?.role === 'ADMIN' || user?.role === 'TEACHER',
    retry: false,
  });

  const departmentOptions = useMemo(() => {
    const list = data ?? [];
    const counts = new Map<string, number>();
    for (const item of list) {
      if (item.department) {
        counts.set(item.department, (counts.get(item.department) ?? 0) + 1);
      }
    }
    return [
      { value: 'ALL', label: 'All departments', count: list.length },
      ...Array.from(counts.entries()).map(([dep, count]) => ({
        value: dep,
        label: dep,
        count,
      })),
    ];
  }, [data]);

  const filteredData = useMemo(() => {
    if (!data) return [];
    if (departmentFilter === 'ALL') return data;
    return data.filter((s) => s.department === departmentFilter);
  }, [data, departmentFilter]);

  // Preserved DELETE /spotlights/:id mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/spotlights/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['spotlights'] });
      setSelectedSpotlight(null);
    },
  });

  const canManage = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-4 font-sans sm:px-6 md:py-8">
      {/* Two26 Selected Works Header */}
      <header className="rounded-[32px] border border-border bg-[var(--canvas-blush)] p-6 sm:p-10 md:p-12">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Two26StickerPill tone="ink" tilt="left" dotColor="#FF5400">
                Department Spotlight
              </Two26StickerPill>
              <Two26StickerPill
                tone="surface"
                tilt="right"
                icon={<TrophyIcon size={14} className="text-[#FF5400]" />}
              >
                Public Proof of Excellence
              </Two26StickerPill>
            </div>

            <h1 className="font-display-condensed text-5xl sm:text-6xl md:text-7xl font-bold leading-[0.96] tracking-[-0.028em] text-foreground">
              Selected{' '}
              <AnnotatedText variant="wavy" color="#FF5400">
                <span className="italic text-[#FF5400]">victories</span>.
              </AnnotatedText>
            </h1>

            <p className="max-w-[58ch] text-base sm:text-lg font-medium leading-relaxed text-foreground/80 [text-wrap:pretty]">
              National CTF placements, hackathon podiums, security research publications, and major student milestones across the department.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {canManage && (
              <Two26ActionPill
                to="/hall-of-fame/new"
                variant="ink"
                size="md"
                icon={<Add01Icon size={15} />}
              >
                Publish victory
              </Two26ActionPill>
            )}
            <Two26ActionPill to="/leaderboard" variant="surface" size="md">
              Live standings
            </Two26ActionPill>
          </div>
        </div>

        {/* Department Filter Strip */}
        <div className="mt-8 flex flex-col gap-3 border-t border-foreground/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground/70 tabular-nums">
            Showing {filteredData.length} of {data?.length ?? 0} verified highlights
          </span>

          {departmentOptions.length > 1 ? (
            <SegmentedToggleButton
              size="sm"
              options={departmentOptions}
              value={departmentFilter}
              onValueChange={(val) => setDepartmentFilter(val)}
              aria-label="Filter spotlight by department"
            />
          ) : (
            <span className="w-fit rounded-full border border-border bg-card px-3.5 py-1.5 font-mono text-xs font-semibold text-foreground tabular-nums">
              All departments ({data?.length ?? 0})
            </span>
          )}
        </div>
      </header>

      {/* Two26 2-Column Selected Works Showcase Grid */}
      {isLoading && !isError ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-[28px] border border-border bg-card px-6 py-20">
          <CryptidCipherLoader
            size="lg"
            label="Department Spotlight"
            phrases={[
              'Curating department victories…',
              'Checking verified archive…',
            ]}
          />
        </div>
      ) : filteredData.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[28px] border border-dashed border-border bg-card px-6 py-20 text-center">
          <span className="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-secondary text-[#FF5400]">
            <SparklesIcon size={26} />
          </span>
          <h2 className="font-display-condensed text-3xl sm:text-4xl font-bold text-foreground">
            {departmentFilter === 'ALL' ? (
              <>
                No <span className="italic text-[#FF5400]">victories</span> published yet.
              </>
            ) : (
              <>
                No highlights in{' '}
                <span className="italic text-[#FF5400]">{departmentFilter}</span>.
              </>
            )}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            When students place in CTFs, win hackathons, or publish security research, faculty highlights appear here for recruiters and peers.
          </p>
          {departmentFilter !== 'ALL' ? (
            <div className="mt-6">
              <Two26ActionPill
                variant="surface"
                size="sm"
                onClick={() => setDepartmentFilter('ALL')}
              >
                Show all departments
              </Two26ActionPill>
            </div>
          ) : canManage ? (
            <div className="mt-6">
              <Two26ActionPill to="/hall-of-fame/new" variant="ink" size="sm">
                Publish the first victory
              </Two26ActionPill>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:gap-8">
          {filteredData.map((spotlight, index) => {
            const kickerParts = [
              spotlight.department,
              spotlight.year,
            ].filter(Boolean);
            const kickerText =
              kickerParts.length > 0
                ? kickerParts.join(' • ')
                : 'Department Victory';

            return (
              <article
                key={spotlight.id}
                onClick={() => setSelectedSpotlight(spotlight)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedSpotlight(spotlight);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`Read achievement details for ${spotlight.title}`}
                className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-[28px] border border-border bg-card text-card-foreground shadow-[0_12px_32px_-16px_rgba(13,13,13,0.12)] outline-none transition-[transform,border-color,box-shadow] duration-180 ease-[var(--ease-out)] hover-fine:hover:-translate-y-1 hover-fine:hover:border-[#FF5400]/50 focus-visible:ring-2 focus-visible:ring-[#FF5400]/45"
              >
                {/* Media Frame */}
                <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-border bg-secondary">
                  {spotlight.image ? (
                    <img
                      src={spotlight.image}
                      alt={spotlight.title}
                      className="h-full w-full object-cover transition-transform duration-200 ease-[var(--ease-out)] hover-fine:group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--canvas-blush)]/65 p-6 text-center">
                      <span className="inline-flex size-14 items-center justify-center rounded-2xl border border-[#FF5400]/25 bg-card text-[#FF5400]">
                        <TrophyIcon size={28} />
                      </span>
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground tabular-nums">
                        Record #{String(index + 1).padStart(2, '0')}
                      </span>
                    </div>
                  )}

                  {spotlight.cashPrize && (
                    <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1 font-mono text-xs font-bold text-foreground shadow-sm backdrop-blur-sm tabular-nums">
                      <Award01Icon size={14} className="text-[#FF5400]" />
                      <span>{spotlight.cashPrize}</span>
                    </span>
                  )}
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  {/* Vermilion Kicker + Circular Vermilion Action Button */}
                  <div className="mb-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FF5400] tabular-nums">
                        {kickerText}
                      </p>
                      <h2 className="mt-1.5 line-clamp-2 font-display-condensed text-3xl sm:text-4xl font-extrabold leading-[0.96] tracking-[-0.025em] text-foreground">
                        {spotlight.title}
                      </h2>
                    </div>

                    <span
                      aria-hidden="true"
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FF5400] text-white transition-transform duration-150 ease-[var(--ease-out)] hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:-translate-y-0.5"
                    >
                      <ArrowUpRight01Icon size={18} />
                    </span>
                  </div>

                  <p className="mb-5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {spotlight.description}
                  </p>

                  {/* Tagged Student Pills */}
                  {spotlight.taggedStudents && spotlight.taggedStudents.length > 0 && (
                    <div className="mb-5 flex flex-wrap items-center gap-1.5">
                      {spotlight.taggedStudents.slice(0, 4).map((student) => (
                        <RouterLink
                          key={student.id}
                          to={`/profile/${student.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/65 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary"
                        >
                          {student.avatar ? (
                            <img
                              src={student.avatar}
                              alt=""
                              className="size-4 rounded-full object-cover"
                            />
                          ) : (
                            <span className="inline-flex size-4 items-center justify-center rounded-full bg-card font-mono text-[9px] font-bold">
                              {student.name.charAt(0)}
                            </span>
                          )}
                          <span>{student.name}</span>
                        </RouterLink>
                      ))}
                      {spotlight.taggedStudents.length > 4 && (
                        <span className="inline-flex items-center rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                          +{spotlight.taggedStudents.length - 4}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="mt-auto flex items-center justify-between border-t border-border pt-4 font-mono text-xs text-muted-foreground tabular-nums">
                    <span>Published by {spotlight.author?.name ?? 'Faculty'}</span>
                    <span>{formatSpotlightDate(spotlight.createdAt)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Clean 200ms var(--ease-out) Detail Modal (@base-ui/react Dialog) */}
      <Dialog
        open={Boolean(selectedSpotlight)}
        onOpenChange={(open) => {
          if (!open) setSelectedSpotlight(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-0 gap-0">
          {selectedSpotlight && (
            <div>
              {selectedSpotlight.image && (
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-border bg-secondary">
                  <img
                    src={selectedSpotlight.image}
                    alt={selectedSpotlight.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-6 p-6 sm:p-8">
                <DialogHeader className="pr-8">
                  <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider tabular-nums">
                    {selectedSpotlight.department && (
                      <span className="rounded-full bg-[#FF5400]/12 px-2.5 py-0.5 text-[#FF5400]">
                        {selectedSpotlight.department}
                      </span>
                    )}
                    {selectedSpotlight.year && (
                      <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-foreground">
                        {selectedSpotlight.year}
                      </span>
                    )}
                    {selectedSpotlight.cashPrize && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-foreground">
                        <Award01Icon size={13} className="text-[#FF5400]" />
                        {selectedSpotlight.cashPrize}
                      </span>
                    )}
                  </div>

                  <DialogTitle className="font-display-condensed text-3xl sm:text-4xl font-bold leading-[1.02] text-foreground">
                    {selectedSpotlight.title}
                  </DialogTitle>

                  <DialogDescription className="font-mono text-xs text-muted-foreground tabular-nums">
                    Published by {selectedSpotlight.author?.name ?? 'Faculty'} •{' '}
                    {formatSpotlightDate(selectedSpotlight.createdAt)}
                  </DialogDescription>
                </DialogHeader>

                {/* Students Recognized */}
                {selectedSpotlight.taggedStudents &&
                  selectedSpotlight.taggedStudents.length > 0 && (
                    <div>
                      <h3 className="mb-2.5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <UserGroupIcon size={14} className="text-[#FF5400]" />
                        <span>Students Recognized</span>
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedSpotlight.taggedStudents.map((student) => (
                          <RouterLink
                            key={student.id}
                            to={`/profile/${student.id}`}
                            onClick={() => setSelectedSpotlight(null)}
                            className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/65 px-3 py-1.5 text-xs font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary"
                          >
                            {student.avatar ? (
                              <img
                                src={student.avatar}
                                alt=""
                                className="size-5 rounded-full object-cover"
                              />
                            ) : (
                              <span className="inline-flex size-5 items-center justify-center rounded-full bg-card font-mono text-[10px] font-bold">
                                {student.name.charAt(0)}
                              </span>
                            )}
                            <span>{student.name}</span>
                          </RouterLink>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Achievement Summary */}
                <div>
                  <h3 className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Achievement Summary
                  </h3>
                  <p className="whitespace-pre-wrap text-sm sm:text-base leading-relaxed text-foreground/90">
                    {selectedSpotlight.description}
                  </p>
                </div>

                {/* External Proof Links */}
                {selectedSpotlight.links && selectedSpotlight.links.length > 0 && (
                  <div>
                    <h3 className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      External Links &amp; Proof
                    </h3>
                    <div className="flex flex-wrap gap-2.5">
                      {selectedSpotlight.links.map((link, idx) => (
                        <Two26ActionPill
                          key={`${idx}-${link.url}`}
                          href={link.url}
                          external
                          variant="surface"
                          size="sm"
                        >
                          {link.label}
                        </Two26ActionPill>
                      ))}
                    </div>
                  </div>
                )}

                {/* Admin / Teacher Delete */}
                {canManage && (
                  <div className="flex items-center justify-end border-t border-border pt-5">
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      aria-busy={deleteMutation.isPending || undefined}
                      onClick={() => deleteMutation.mutate(selectedSpotlight.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-4 py-2 text-xs font-semibold text-destructive transition-[background-color,color,transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-destructive hover-fine:hover:text-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                    >
                      {deleteMutation.isPending ? (
                        <CryptidStrobeSpinner size={14} aria-hidden />
                      ) : (
                        <Trash2 className="size-3.5" aria-hidden />
                      )}
                      <span>
                        {deleteMutation.isPending ? 'Removing…' : 'Delete highlight'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default HallOfFame;
