import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { ArrowUpRight, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  CryptidCipherLoader,
  CryptidStrobeSpinner,
} from '@/components/opensourceui';
import {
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

  const { data, isLoading, isError } = useQuery<SpotlightItem[]>({
    queryKey: ['spotlights'],
    queryFn: async () => {
      const res = await api.get('/spotlights');
      return res.data.spotlights || [];
    },
    retry: false,
  });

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
      {/* Dark Obsidian Architectural Spotlight Header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0B0A09] px-6 py-10 text-[#F4EFEA] sm:px-10 md:py-14">
        <img
          src="/assets/bg/hero-bg.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[72%_58%] opacity-58"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/96 via-[#0B0A09]/82 to-[#0B0A09]/48"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/36 to-[#0B0A09]/68"
        />

        <div className="relative z-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl space-y-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
                Department Spotlight &middot; Public Proof of Excellence
              </p>

              <h1 className="font-display-condensed text-4xl font-bold leading-[0.98] tracking-[-0.026em] text-[#F4EFEA] sm:text-5xl md:text-6xl">
                Selected{' '}
                <span className="italic text-[#F4EFEA]/85">victories.</span>
              </h1>

              <p className="max-w-[58ch] font-sans text-base leading-relaxed text-[#D6CFC7] sm:text-lg [text-wrap:pretty]">
                National CTF placements, hackathon podiums, security research publications, and major student milestones across the department.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canManage && (
                <RouterLink
                  to="/hall-of-fame/new"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F4EFEA] px-5 py-2.5 font-sans text-sm font-semibold text-[#100F0E] transition-opacity duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>Publish victory</span>
                </RouterLink>
              )}
              <RouterLink
                to="/leaderboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 font-sans text-sm font-semibold text-[#F4EFEA] transition-colors duration-150 hover-fine:hover:border-white/35 hover-fine:hover:bg-white/12 motion-reduce:transition-none"
              >
                <span>Live standings</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </RouterLink>
            </div>
          </div>

          {/* Department Filter Strip */}
          <div className="mt-8 flex flex-col gap-3 border-t border-white/12 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#D6CFC7] tabular-nums">
              Showing {filteredData.length} of {data?.length ?? 0} verified highlights
            </span>

            <div
              role="tablist"
              aria-label="Filter spotlight by department"
              className="flex flex-wrap items-center gap-2"
            >
              {departmentOptions.map((opt) => {
                const isSelected = departmentFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setDepartmentFilter(opt.value)}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none tabular-nums ${
                      isSelected
                        ? 'bg-[#F4EFEA] text-[#100F0E]'
                        : 'border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]'
                    }`}
                  >
                    {opt.label} ({opt.count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* 2-Column Editorial Spotlight Grid */}
      {isLoading && !isError ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-3xl border border-border bg-card px-6 py-20">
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
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card px-6 py-20 text-center">
          <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-primary">
            <SparklesIcon size={22} />
          </span>
          <h2 className="font-display-condensed text-3xl font-bold text-foreground sm:text-4xl">
            {departmentFilter === 'ALL' ? (
              <>
                No <span className="italic">victories</span> published yet.
              </>
            ) : (
              <>
                No highlights in{' '}
                <span className="italic">{departmentFilter}</span>.
              </>
            )}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            When students place in CTFs, win hackathons, or publish security research, faculty highlights appear here for recruiters and peers.
          </p>
          {departmentFilter !== 'ALL' ? (
            <button
              type="button"
              onClick={() => setDepartmentFilter('ALL')}
              className="mt-6 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 font-sans text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60 motion-reduce:transition-none"
            >
              Show all departments
            </button>
          ) : canManage ? (
            <RouterLink
              to="/hall-of-fame/new"
              className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 font-sans text-xs font-semibold text-ink-foreground transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none"
            >
              <span>Publish the first victory</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </RouterLink>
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
                ? kickerParts.join(' · ')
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
                className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-3xl border border-border bg-card text-card-foreground outline-none transition-[transform,border-color] duration-200 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-primary/50 motion-reduce:transition-none"
              >
                {/* Media Frame */}
                <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-border bg-[#0B0A09]">
                  {spotlight.image ? (
                    <img
                      src={spotlight.image}
                      alt={spotlight.title}
                      className="h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-out)] hover-fine:group-hover:scale-[1.02] motion-reduce:transform-none motion-reduce:transition-none"
                    />
                  ) : (
                    <div className="relative flex h-full w-full flex-col items-center justify-center gap-2.5 overflow-hidden bg-[#0B0A09] p-6 text-center text-[#F4EFEA]">
                      <img
                        src="/assets/bg/hero-bg.jpg"
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[72%_58%] opacity-48"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/62 to-[#0B0A09]/70"
                      />
                      <span className="relative z-10 inline-flex size-12 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-[#F4EFEA]">
                        <TrophyIcon size={24} />
                      </span>
                      <span className="relative z-10 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7] tabular-nums">
                        Record #{String(index + 1).padStart(2, '0')}
                      </span>
                    </div>
                  )}

                  {spotlight.cashPrize && (
                    <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0B0A09]/90 px-3 py-1 font-mono text-xs font-semibold text-[#F4EFEA] tabular-nums">
                      <Award01Icon size={14} className="text-[#FF5400]" />
                      <span>{spotlight.cashPrize}</span>
                    </span>
                  )}
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  <div className="mb-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary tabular-nums">
                        {kickerText}
                      </p>
                      <h2 className="mt-1.5 line-clamp-2 font-display-condensed text-2xl font-bold leading-[1.04] tracking-[-0.02em] text-foreground sm:text-3xl">
                        {spotlight.title}
                      </h2>
                    </div>

                    <span
                      aria-hidden="true"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary/70 text-foreground transition-colors duration-150 ease-[var(--ease-out)] group-hover:border-ink group-hover:bg-ink group-hover:text-ink-foreground motion-reduce:transition-none"
                    >
                      <ArrowUpRight size={16} />
                    </span>
                  </div>

                  <p className="mb-5 line-clamp-3 font-sans text-sm leading-relaxed text-muted-foreground">
                    {spotlight.description}
                  </p>

                  {/* Tagged Student Pills */}
                  {spotlight.taggedStudents &&
                    spotlight.taggedStudents.length > 0 && (
                      <div className="mb-5 flex flex-wrap items-center gap-1.5">
                        {spotlight.taggedStudents.slice(0, 4).map((student) => (
                          <RouterLink
                            key={student.id}
                            to={`/profile/${student.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/65 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary"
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
                    <span>
                      Published by {spotlight.author?.name ?? 'Faculty'}
                    </span>
                    <span>{formatSpotlightDate(spotlight.createdAt)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <Dialog
        open={Boolean(selectedSpotlight)}
        onOpenChange={(open) => {
          if (!open) setSelectedSpotlight(null);
        }}
      >
        <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-2xl">
          {selectedSpotlight && (
            <div>
              {selectedSpotlight.image && (
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-border bg-[#0B0A09]">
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
                      <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-primary">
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
                        <Award01Icon size={13} className="text-primary" />
                        {selectedSpotlight.cashPrize}
                      </span>
                    )}
                  </div>

                  <DialogTitle className="font-display-condensed text-3xl font-bold leading-[1.02] text-foreground sm:text-4xl">
                    {selectedSpotlight.title}
                  </DialogTitle>

                  <DialogDescription className="font-mono text-xs text-muted-foreground tabular-nums">
                    Published by {selectedSpotlight.author?.name ?? 'Faculty'}{' '}
                    &middot; {formatSpotlightDate(selectedSpotlight.createdAt)}
                  </DialogDescription>
                </DialogHeader>

                {/* Students Recognized */}
                {selectedSpotlight.taggedStudents &&
                  selectedSpotlight.taggedStudents.length > 0 && (
                    <div>
                      <h3 className="mb-2.5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <UserGroupIcon size={14} className="text-primary" />
                        <span>Students Recognized</span>
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedSpotlight.taggedStudents.map((student) => (
                          <RouterLink
                            key={student.id}
                            to={`/profile/${student.id}`}
                            onClick={() => setSelectedSpotlight(null)}
                            className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/65 px-3 py-1.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary"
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
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 sm:text-base">
                    {selectedSpotlight.description}
                  </p>
                </div>

                {/* External Proof Links */}
                {selectedSpotlight.links &&
                  selectedSpotlight.links.length > 0 && (
                    <div>
                      <h3 className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        External Links &amp; Proof
                      </h3>
                      <div className="flex flex-wrap gap-2.5">
                        {selectedSpotlight.links.map((link, idx) => (
                          <a
                            key={`${idx}-${link.url}`}
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 font-sans text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60"
                          >
                            <span>{link.label}</span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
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
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-4 py-2 text-xs font-semibold text-destructive transition-[background-color,color,transform,opacity] duration-150 hover-fine:hover:bg-destructive hover-fine:hover:text-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                    >
                      {deleteMutation.isPending ? (
                        <CryptidStrobeSpinner size={14} aria-hidden />
                      ) : (
                        <Trash2 className="size-3.5" aria-hidden />
                      )}
                      <span>
                        {deleteMutation.isPending
                          ? 'Removing…'
                          : 'Delete highlight'}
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
