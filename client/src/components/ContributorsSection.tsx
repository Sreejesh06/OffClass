import type React from 'react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  GitCommit,
  GitFork,
  GitPullRequest,
  Minus,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  CopyButton,
  CryptidStrobeSpinner,
  Two26ActionPill,
  Two26StickerPill,
} from '@/components/opensourceui';
import {
  ArrowUpRight01Icon,
  GithubIcon,
  SparklesIcon,
  TerminalIcon,
  TrophyIcon,
} from '@/components/icons/huge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ContributorPayload {
  rank: number;
  username: string;
  role: string;
  avatarUrl: string;
  githubUrl: string;
  commits: number;
  additions: number;
  deletions: number;
}

interface ContributorsResponse {
  contributors: ContributorPayload[];
  repoUrl: string;
  updatedAt: string;
  cached?: boolean;
}

const FALLBACK_CONTRIBUTORS: ContributorPayload[] = [
  {
    rank: 1,
    username: 'Sreejesh06',
    role: 'Lead Architect & Full-Stack',
    avatarUrl: 'https://github.com/Sreejesh06.png',
    githubUrl: 'https://github.com/Sreejesh06',
    commits: 30,
    additions: 145899,
    deletions: 26814,
  },
  {
    rank: 2,
    username: 'TheSabari07',
    role: 'Core Contributor & Deep Analysis',
    avatarUrl: 'https://github.com/TheSabari07.png',
    githubUrl: 'https://github.com/TheSabari07',
    commits: 21,
    additions: 17957,
    deletions: 4556,
  },
];

export const ContributorsSection: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Preserved GET /contributors telemetry query + FALLBACK_CONTRIBUTORS + refetch()
  const { data, isFetching, refetch } = useQuery<ContributorsResponse>({
    queryKey: ['contributors-telemetry'],
    queryFn: async () => {
      try {
        const res = await api.get('/contributors');
        return res.data;
      } catch (err) {
        console.warn('Using baseline telemetry fallback', err);
        return {
          contributors: FALLBACK_CONTRIBUTORS,
          repoUrl: 'https://github.com/Sreejesh06/Cryptid',
          updatedAt: new Date().toISOString(),
        };
      }
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const contributors =
    data?.contributors && data.contributors.length > 0
      ? data.contributors
      : FALLBACK_CONTRIBUTORS;
  const rawRepoUrl = data?.repoUrl || 'https://github.com/Sreejesh06/Cryptid';
  const repoUrl = rawRepoUrl.includes('Sreejesh06/')
    ? 'https://github.com/Sreejesh06/Cryptid'
    : rawRepoUrl;
  const cloneCommand = `git clone ${repoUrl}.git`;

  const totalCommits = contributors.reduce((acc, c) => acc + c.commits, 0);
  const totalAdditions = contributors.reduce((acc, c) => acc + c.additions, 0);
  const totalDeletions = contributors.reduce((acc, c) => acc + c.deletions, 0);

  return (
    <section
      id="contributors"
      className="relative mx-auto w-full max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 md:py-28"
    >
      {/* Studio Section Header */}
      <div className="mb-12 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-4">
          <Two26StickerPill
            tone="surface"
            tilt="left"
            icon={<GithubIcon size={14} className="text-[#FF5400]" />}
          >
            Student-Built Open Source
          </Two26StickerPill>

          <h2 className="font-display-condensed text-4xl sm:text-5xl md:text-6xl font-bold text-foreground">
            Engineered by <span className="italic text-[#FF5400]">department</span> builders.
          </h2>

          <p className="max-w-[58ch] text-base leading-relaxed text-muted-foreground [text-wrap:pretty]">
            Cryptid is built and maintained by students for our own department. Live GitHub telemetry tracks every merged pull request, commit, and line refined.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Two26ActionPill
            variant="ink"
            size="md"
            onClick={() => setIsModalOpen(true)}
          >
            How to contribute
          </Two26ActionPill>

          <Two26ActionPill
            href={repoUrl}
            external
            variant="surface"
            size="md"
          >
            View GitHub repo
          </Two26ActionPill>
        </div>
      </div>

      {/* Main Studio Telemetry Shell (1px crisp border) */}
      <div className="overflow-hidden rounded-[28px] border border-border bg-card text-card-foreground shadow-[0_16px_40px_-16px_rgba(13,13,13,0.10)]">
        {/* Top Bar: Repo Clone Strip + Aggregate Counters */}
        <div className="flex flex-col gap-4 border-b border-border bg-secondary/45 px-5 py-4 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground">
              <TerminalIcon size={17} className="text-[#FF5400]" />
            </span>
            <div className="flex flex-wrap items-center gap-2 rounded-full border border-border bg-card py-1 pr-1.5 pl-3.5 font-mono text-xs text-foreground">
              <code className="max-w-[240px] truncate sm:max-w-none">{cloneCommand}</code>
              <CopyButton
                value={cloneCommand}
                label="Copy"
                copiedLabel="Copied"
                size="sm"
                variant="ink"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-muted-foreground">
              <GitCommit className="size-3.5 text-[#FF5400]" />
              <span>
                <strong className="text-foreground">{totalCommits.toLocaleString()}</strong> commits
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-muted-foreground">
              <SparklesIcon size={14} className="text-[#FF5400]" />
              <span>
                <strong className="text-foreground">
                  {(totalAdditions + totalDeletions).toLocaleString()}
                </strong>{' '}
                lines touched
              </span>
            </div>

            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              aria-busy={isFetching || undefined}
              title="Refresh GitHub telemetry"
              aria-label="Refresh GitHub telemetry"
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-[color,border-color,transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-foreground active:scale-[0.97] disabled:pointer-events-none disabled:opacity-75"
            >
              {isFetching ? (
                <CryptidStrobeSpinner size={14} className="text-[#FF5400]" aria-hidden />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden />
              )}
            </button>
          </div>
        </div>

        {/* Contributors Grid */}
        <div className="grid grid-cols-1 gap-5 p-5 sm:p-8 lg:grid-cols-2">
          {contributors.map((c) => {
            const totalLines = c.additions + c.deletions;

            return (
              <article
                key={c.username}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-background/60 p-5 sm:p-6 transition-[transform,border-color,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-[#FF5400]/45 hover-fine:hover:bg-background"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="relative shrink-0">
                        <img
                          src={c.avatarUrl}
                          alt={c.username}
                          className="size-14 rounded-2xl border border-border bg-secondary object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = `https://github.com/${c.username}.png`;
                          }}
                        />
                        <span className="absolute -right-2 -bottom-1.5 inline-flex items-center gap-0.5 rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-bold text-foreground shadow-2xs tabular-nums">
                          <TrophyIcon size={11} className="text-[#FF5400]" />#{c.rank}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <a
                          href={c.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-sans text-lg font-bold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:text-[#FF5400]"
                        >
                          <span className="truncate">{c.username}</span>
                          <ArrowUpRight01Icon size={15} className="text-muted-foreground" />
                        </a>
                        <p className="text-xs font-medium text-muted-foreground">{c.role}</p>
                      </div>
                    </div>

                    <a
                      href={c.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-mono text-xs font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50"
                    >
                      <GithubIcon size={14} />
                      <span>Profile</span>
                    </a>
                  </div>

                  {/* 3-Column Metrics */}
                  <div className="mt-5 grid grid-cols-3 gap-2.5 font-mono tabular-nums">
                    <div className="rounded-xl border border-border bg-card p-3">
                      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <GitCommit className="size-3 text-[#FF5400]" /> Commits
                      </span>
                      <p className="mt-1 text-xl font-bold text-foreground">
                        {c.commits.toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-3">
                      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--house-green)]">
                        <Plus className="size-3" /> Added
                      </span>
                      <p className="mt-1 text-xl font-bold text-[var(--house-green)]">
                        +{c.additions.toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-3">
                      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--house-red)]">
                        <Minus className="size-3" /> Refined
                      </span>
                      <p className="mt-1 text-xl font-bold text-[var(--house-red)]">
                        -{c.deletions.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border pt-3.5 font-mono text-xs tabular-nums">
                  <span className="text-muted-foreground">
                    <strong className="text-foreground">{totalLines.toLocaleString()}</strong> lines contributed
                  </span>

                  <a
                    href={`${repoUrl}/commits?author=${c.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#FF5400] underline-offset-4 transition-opacity duration-150 ease-[var(--ease-out)] hover-fine:hover:underline"
                  >
                    Commit log →
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom Notice Bar */}
        <div className="flex flex-col items-start justify-between gap-3 border-t border-border bg-secondary/35 px-5 py-3.5 font-mono text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-8">
          <span>
            Merged pull requests into <code className="font-semibold text-foreground">main</code> appear automatically via the GitHub Contributors API.
          </span>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="cursor-pointer font-semibold text-[#FF5400] underline-offset-4 transition-opacity duration-150 ease-[var(--ease-out)] hover-fine:hover:underline"
          >
            Read contribution workflow →
          </button>
        </div>
      </div>

      {/* @base-ui/react Studio Contribution Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-xl rounded-3xl p-6 sm:p-7">
          <DialogHeader>
            <span className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FF5400]/12 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF5400]">
              Department Open Source
            </span>
            <DialogTitle className="font-display-condensed text-3xl font-bold text-foreground">
              Contribute to <span className="italic text-[#FF5400]">Cryptid</span>.
            </DialogTitle>
            <DialogDescription>
              Students maintain the platform together. Every merged PR updates the live builder leaderboard automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex items-start gap-3.5 rounded-2xl border border-border bg-secondary/45 p-3.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] font-mono text-xs font-bold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] tabular-nums">
                01
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <GitFork className="size-3.5 text-[#FF5400]" /> Fork &amp; clone the repository
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-1.5 font-mono text-xs">
                  <code className="truncate text-foreground">{cloneCommand}</code>
                  <CopyButton value={cloneCommand} size="sm" label="Copy" copiedLabel="Copied" />
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-border bg-secondary/45 p-3.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] font-mono text-xs font-bold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] tabular-nums">
                02
              </span>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <BookOpen className="size-3.5 text-[#FF5400]" /> Pick an open issue
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Choose a sync connector, house leaderboard improvement, accessibility fix, or faculty workflow task.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-border bg-secondary/45 p-3.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#FF5400] font-mono text-xs font-bold text-white tabular-nums">
                03
              </span>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <GitPullRequest className="size-3.5 text-[#FF5400]" /> Open a verified PR to main
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Once faculty or student maintainers review and merge your branch, GitHub telemetry indexes your commits automatically.
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2.5 sm:justify-between">
            <Two26ActionPill href={`${repoUrl}/issues`} external variant="ink" size="sm">
              Browse open issues
            </Two26ActionPill>
            <Two26ActionPill href={`${repoUrl}/pulls`} external variant="surface" size="sm">
              View pull requests
            </Two26ActionPill>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};
