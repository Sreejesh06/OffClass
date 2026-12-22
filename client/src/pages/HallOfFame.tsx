import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { toSafeExternalHref } from '../lib/safeUrl';
import { formatBatchBadge } from 'shared';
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
  yearOfStudy?: number | null;
  yearLabel?: string | null;
  batchLabel?: string | null;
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
  const { hasPermission } = useAuth();
  const canManage = hasPermission('spotlights:manage');
  const queryClient = useQueryClient();

  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [selectedSpotlight, setSelectedSpotlight] =
    useState<SpotlightItem | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<SpotlightItem[]>({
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
    enabled: canManage,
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
      void queryClient.invalidateQueries({ queryKey: ['spotlights'] });
      void queryClient.invalidateQueries({ queryKey: ['hero-hall-of-fame'] });
      setConfirmingDelete(false);
      setSelectedSpotlight(null);
    },
  });

  const openSpotlightModal = (item: SpotlightItem) => {
    setConfirmingDelete(false);
    deleteMutation.reset();
    setSelectedSpotlight(item);
  };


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
                Department of CSE (Cybersecurity) &middot; SECE
              </p>

              <h1 className="font-display-condensed text-4xl font-bold leading-[0.98] tracking-[-0.026em] text-[#F4EFEA] sm:text-5xl md:text-6xl">
                Hall of{' '}
                <span className="italic text-[#F4EFEA]/85">Fame.</span>
              </h1>

              <p className="max-w-[58ch] font-sans text-base leading-relaxed text-[#D6CFC7] sm:text-lg [text-wrap:pretty]">
                Verified internships, CTF podiums, industry certifications, OWASP chapter milestones, and faculty highlights from Sri Eshwar College of Engineering.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canManage && (
                <RouterLink
                  to="/hall-of-fame/new"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F4EFEA] px-5 py-2.5 font-sans text-sm font-semibold text-[#100F0E] transition-opacity duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>Add highlight</span>
                </RouterLink>
              )}
              <a
                href="https://www.linkedin.com/company/department-of-cse-cybersecurity/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 font-sans text-sm font-semibold text-[#F4EFEA] transition-colors duration-150 hover-fine:hover:border-white/35 hover-fine:hover:bg-white/12 motion-reduce:transition-none"
              >
                <span>Department LinkedIn</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
              <RouterLink
                to="/leaderboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 font-sans text-sm font-semibold text-[#F4EFEA] transition-colors duration-150 hover-fine:hover:border-white/35 hover-fine:hover:bg-white/12 motion-reduce:transition-none"
              >
                <span>View leaderboard</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </RouterLink>
            </div>
          </div>

          {/* Department Filter Strip */}
          <div className="mt-8 flex flex-col gap-3 border-t border-white/12 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#D6CFC7] tabular-nums">
              {isLoading
                ? 'Loading highlights…'
                : isError
                  ? 'Could not load highlights'
                  : `Showing ${filteredData.length} of ${data?.length ?? 0} highlights`}
            </span>

            {!isLoading && !isError && departmentOptions.length > 1 ? (
              <div
                role="tablist"
                aria-label="Filter Hall of Fame by department"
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
                      className={`min-h-9 cursor-pointer rounded-full px-4 py-2 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none tabular-nums ${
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
            ) : null}
          </div>
        </div>
      </header>

      {/* 2-Column Editorial Spotlight Grid */}
      {isLoading ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-3xl border border-border bg-card px-6 py-20">
          <CryptidCipherLoader
            size="lg"
            label="Hall of Fame"
            phrases={[
              'Loading Hall of Fame…',
              'Fetching highlights…',
            ]}
          />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-card px-6 py-16 text-center"
        >
          <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
            <AlertCircle size={22} />
          </span>
          <h2 className="font-display-condensed text-3xl font-bold text-foreground">
            Could not load Hall of Fame highlights.
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            The highlights feed did not respond. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-6 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-sans text-xs font-semibold text-ink-foreground transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredData.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card px-6 py-20 text-center">
          <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-primary">
            <SparklesIcon size={22} />
          </span>
          <h2 className="font-display-condensed text-3xl font-bold text-foreground sm:text-4xl">
            {departmentFilter === 'ALL' ? (
              <>
                No <span className="italic">highlights</span> yet.
              </>
            ) : (
              <>
                No highlights in{' '}
                <span className="italic">{departmentFilter}</span>.
              </>
            )}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            Faculty add CTF placements, hackathon wins, and research highlights here once verified.
          </p>
          {departmentFilter !== 'ALL' ? (
            <button
              type="button"
              onClick={() => setDepartmentFilter('ALL')}
              className="mt-6 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-5 py-2 font-sans text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60 motion-reduce:transition-none"
            >
              Show all departments
            </button>
          ) : canManage ? (
            <RouterLink
              to="/hall-of-fame/new"
              className="mt-6 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 font-sans text-xs font-semibold text-ink-foreground transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none"
            >
              <span>Add highlight</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </RouterLink>
          ) : (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <RouterLink
                to="/leaderboard"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 font-sans text-xs font-semibold text-ink-foreground transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none"
              >
                <span>View leaderboard</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </RouterLink>
              <RouterLink
                to="/houses"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-5 py-2.5 font-sans text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60 motion-reduce:transition-none"
              >
                <span>Browse houses</span>
              </RouterLink>
            </div>
          )}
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
                : 'Hall of Fame';

            return (
              <article
                key={spotlight.id}
                className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card text-card-foreground transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-foreground/30 focus-within:ring-2 focus-within:ring-primary/50 motion-reduce:transition-none"
              >
                {/* Media Frame */}
                <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden border-b border-border bg-[#0B0A09]">
                  {spotlight.image ? (
                    <>
                      <img
                        src={spotlight.image}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
                      />
                      <img
                        src={spotlight.image}
                        alt={spotlight.title}
                        className="relative z-10 h-full w-full object-contain transition-transform duration-300 ease-[var(--ease-out)] hover-fine:group-hover:scale-[1.02] motion-reduce:transform-none motion-reduce:transition-none"
                      />
                    </>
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
                    <span className="absolute top-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0B0A09]/90 px-3 py-1 font-mono text-xs font-semibold text-[#F4EFEA] tabular-nums">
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
                        <button
                          type="button"
                          onClick={() => openSpotlightModal(spotlight)}
                          aria-label={`View highlight: ${spotlight.title}`}
                          className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:z-0 after:content-['']"
                        >
                          {spotlight.title}
                        </button>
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
                        {spotlight.taggedStudents.slice(0, 4).map((student) => {
                          const batchBadge = formatBatchBadge({
                            yearLabel: student.yearLabel,
                            batchLabel: student.batchLabel,
                          });
                          return (
                            <RouterLink
                              key={student.id}
                              to={`/profile/${student.id}`}
                              className="relative z-10 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-secondary/65 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary"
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
                              {batchBadge ? (
                                <span className="rounded-full border border-border/80 bg-card/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                                  {batchBadge}
                                </span>
                              ) : null}
                            </RouterLink>
                          );
                        })}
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
          if (!open) {
            setConfirmingDelete(false);
            deleteMutation.reset();
            setSelectedSpotlight(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-2xl">
          {selectedSpotlight && (
            <div>
              {selectedSpotlight.image && (
                <div className="relative flex max-h-[480px] w-full items-center justify-center overflow-hidden border-b border-border bg-[#0B0A09] p-3">
                  <img
                    src={selectedSpotlight.image}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
                  />
                  <img
                    src={selectedSpotlight.image}
                    alt={selectedSpotlight.title}
                    className="relative z-10 max-h-[456px] w-auto rounded-xl object-contain"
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
                        {selectedSpotlight.taggedStudents.map((student) => {
                          const batchBadge = formatBatchBadge({
                            yearLabel: student.yearLabel,
                            batchLabel: student.batchLabel,
                          });
                          return (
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
                              {batchBadge ? (
                                <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                                  {batchBadge}
                                </span>
                              ) : null}
                            </RouterLink>
                          );
                        })}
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
                {(() => {
                  const safeLinks = (selectedSpotlight.links ?? []).flatMap((link) => {
                    const href = toSafeExternalHref(link.url);
                    return href ? [{ ...link, href }] : [];
                  });
                  if (safeLinks.length === 0) return null;
                  return (
                    <div>
                      <h3 className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        External Links &amp; Proof
                      </h3>
                      <div className="flex flex-wrap gap-2.5">
                        {safeLinks.map((link, idx) => (
                          <a
                            key={`${idx}-${link.href}`}
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 font-sans text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60"
                          >
                            <span>{link.label}</span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Admin / Teacher Delete */}
                {canManage && (
                  <div className="space-y-3 border-t border-border pt-5">
                    {deleteMutation.isError ? (
                      <div
                        role="alert"
                        className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
                      >
                        <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                        <span>Could not delete this highlight. Please try again.</span>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {confirmingDelete ? (
                        <>
                          <span className="mr-auto text-xs font-medium text-muted-foreground">
                            Delete this highlight permanently?
                          </span>
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => setConfirmingDelete(false)}
                            className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            aria-busy={deleteMutation.isPending || undefined}
                            onClick={() => deleteMutation.mutate(selectedSpotlight.id)}
                            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-destructive px-4 py-2 text-xs font-semibold text-white transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                          >
                            {deleteMutation.isPending ? (
                              <CryptidStrobeSpinner size={14} aria-hidden />
                            ) : (
                              <Trash2 className="size-3.5" aria-hidden />
                            )}
                            <span>
                              {deleteMutation.isPending
                                ? 'Removing…'
                                : 'Confirm delete'}
                            </span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            deleteMutation.reset();
                            setConfirmingDelete(true);
                          }}
                          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-4 py-2 text-xs font-semibold text-destructive transition-[background-color,color,transform] duration-150 hover-fine:hover:bg-destructive hover-fine:hover:text-white active:scale-[0.97]"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                          <span>Delete highlight</span>
                        </button>
                      )}
                    </div>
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
