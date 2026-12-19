import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { AlertCircle, ChevronDown, Plus, Trash2, Wallet } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Settings01Icon } from '@/components/icons/huge';
import { type HouseUpperKey } from '@/lib/houses';
import { cn } from '@/lib/cn';
import { api } from '../lib/api';
import { SkillsToolsCombobox } from './SkillsToolsCombobox';
import { ExperienceDurationPicker } from './ExperienceDurationPicker';

export interface WorkExperience {
  id?: string;
  company: string;
  role: string;
  duration: string;
  description: string;
  isCurrent: boolean;
}

export interface ProfileEditorInitialData {
  bio: string | null;
  workDomain: string | null;
  skills: string[];
  walletAddress?: string | null;
  workExperiences: WorkExperience[];
}

export type ProfileEditorSection = 'identity' | 'skills' | 'experience';

export interface ProfileEditorModalProps {
  initialData: ProfileEditorInitialData;
  onClose: () => void;
  onSaved?: () => void;
  isOnboarding?: boolean;
  initialSection?: ProfileEditorSection;
  house?: HouseUpperKey;
}

interface ExperienceFieldErrors {
  company?: string;
  role?: string;
  duration?: string;
}

const WALLET_REGEX = /^0x[a-fA-F0-9]{40}$/;

export function ProfileEditorModal({
  initialData,
  onClose,
  onSaved,
  isOnboarding = false,
  initialSection = 'identity',
  house,
}: ProfileEditorModalProps) {
  const queryClient = useQueryClient();
  const [bio, setBio] = useState(initialData.bio || '');
  const [workDomain, setWorkDomain] = useState(initialData.workDomain || '');
  const [walletAddress, setWalletAddress] = useState(
    initialData.walletAddress || '',
  );
  const [skills, setSkills] = useState<string[]>(initialData.skills || []);
  const [experiences, setExperiences] = useState<WorkExperience[]>(
    (initialData.workExperiences || []).map((exp) => ({
      ...exp,
      description: exp.description || '',
      isCurrent: Boolean(exp.isCurrent),
    })),
  );
  const [walletOpen, setWalletOpen] = useState(
    Boolean(initialData.walletAddress?.trim()),
  );
  const [walletError, setWalletError] = useState<string | null>(null);
  const [expErrors, setExpErrors] = useState<
    Record<number, ExperienceFieldErrors>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const identitySectionRef = useRef<HTMLElement>(null);
  const skillsSectionRef = useRef<HTMLElement>(null);
  const experienceSectionRef = useRef<HTMLElement>(null);
  const skillsInputRef = useRef<HTMLInputElement>(null);
  const addExpBtnRef = useRef<HTMLButtonElement>(null);
  const firstExpCompanyRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialSection === 'identity') return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    const timer = window.setTimeout(() => {
      if (initialSection === 'skills') {
        skillsSectionRef.current?.scrollIntoView({ behavior, block: 'start' });
        skillsInputRef.current?.focus({ preventScroll: true });
      } else if (initialSection === 'experience') {
        experienceSectionRef.current?.scrollIntoView({
          behavior,
          block: 'start',
        });
        if (experiences.length > 0 && firstExpCompanyRef.current) {
          firstExpCompanyRef.current.focus({ preventScroll: true });
        } else {
          addExpBtnRef.current?.focus({ preventScroll: true });
        }
      }
    }, 60);

    return () => window.clearTimeout(timer);
    // Only run when modal opens for a target section
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSection]);

  const validateWallet = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (!WALLET_REGEX.test(trimmed)) {
      return 'Enter a 42-character Polygon Amoy address starting with 0x, or leave this blank.';
    }
    return null;
  };

  const validateExperienceField = (
    exp: WorkExperience,
    field: keyof ExperienceFieldErrors,
  ): string | undefined => {
    const value = exp[field].trim();
    if (field === 'company' && !value) {
      return 'Enter an organization, lab, or team name.';
    }
    if (field === 'role' && !value) {
      return 'Enter your role or title.';
    }
    if (field === 'duration' && !value) {
      return 'Select a start date or preset time period.';
    }
    return undefined;
  };

  const handleExperienceBlur = (
    index: number,
    field: keyof ExperienceFieldErrors,
  ) => {
    const exp = experiences[index];
    if (!exp) return;
    const errMsg = validateExperienceField(exp, field);
    setExpErrors((prev) => ({
      ...prev,
      [index]: {
        ...prev[index],
        [field]: errMsg,
      },
    }));
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const trimmedWallet = walletAddress.trim();
      await api.patch('/users/me/profile', {
        bio: bio.trim() || null,
        workDomain: workDomain.trim() || null,
        walletAddress: trimmedWallet
          ? trimmedWallet
          : initialData.walletAddress
            ? ''
            : undefined,
        skills,
        workExperiences: experiences.map((e) => ({
          ...e,
          company: e.company.trim(),
          role: e.role.trim(),
          duration: e.duration.trim(),
          description: e.description?.trim() || null,
          isCurrent: Boolean(e.isCurrent),
        })),
      });
    },
    onSuccess: () => {
      setSubmitError(null);
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      onSaved?.();
      onClose();
    },
    onError: (err: unknown) => {
      const maybeAxios = err as {
        response?: { data?: { error?: string } };
        message?: string;
      };
      setSubmitError(
        maybeAxios.response?.data?.error ||
          maybeAxios.message ||
          'Could not save profile. Check your inputs and try again.',
      );
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const wErr = validateWallet(walletAddress);
    setWalletError(wErr);

    const nextExpErrors: Record<number, ExperienceFieldErrors> = {};
    let firstErrorElementId: string | null = wErr
      ? 'profile-wallet-address'
      : null;

    if (wErr) {
      setWalletOpen(true);
    }

    experiences.forEach((exp, index) => {
      const companyErr = validateExperienceField(exp, 'company');
      const roleErr = validateExperienceField(exp, 'role');
      const durationErr = validateExperienceField(exp, 'duration');

      if (companyErr || roleErr || durationErr) {
        nextExpErrors[index] = {
          company: companyErr,
          role: roleErr,
          duration: durationErr,
        };
        if (!firstErrorElementId) {
          if (companyErr) firstErrorElementId = `exp-${index}-company`;
          else if (roleErr) firstErrorElementId = `exp-${index}-role`;
          else firstErrorElementId = `exp-${index}-start-month`;
        }
      }
    });

    setExpErrors(nextExpErrors);

    if (firstErrorElementId) {
      window.setTimeout(() => {
        const el =
          document.getElementById(firstErrorElementId!) ??
          document.getElementById(
            firstErrorElementId!.replace('-start-month', '-legacy-duration'),
          );
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
      }, 20);
      return;
    }

    mutation.mutate();
  };

  const addExperience = () => {
    const nextIdx = experiences.length;
    setExperiences([
      ...experiences,
      { company: '', role: '', duration: '', description: '', isCurrent: false },
    ]);
    window.setTimeout(() => {
      const el = document.getElementById(`exp-${nextIdx}-company`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
    }, 30);
  };

  const updateExperience = <K extends keyof WorkExperience>(
    index: number,
    field: K,
    value: WorkExperience[K],
  ) => {
    setExperiences((prev) => {
      const updated = [...prev];
      const current = updated[index];
      if (!current) return prev;
      updated[index] = { ...current, [field]: value };
      return updated;
    });

    if (field === 'company' || field === 'role' || field === 'duration') {
      const errKey: keyof ExperienceFieldErrors = field;
      setExpErrors((prev) => {
        if (!prev[index]?.[errKey]) return prev;
        return {
          ...prev,
          [index]: {
            ...prev[index],
            [errKey]: undefined,
          },
        };
      });
    }
  };

  const updateExperienceDuration = (
    index: number,
    duration: string,
    isCurrent: boolean,
  ) => {
    setExperiences((prev) => {
      const updated = [...prev];
      const current = updated[index];
      if (!current) return prev;
      updated[index] = { ...current, duration, isCurrent };
      return updated;
    });

    setExpErrors((prev) => {
      if (!prev[index]?.duration) return prev;
      return {
        ...prev,
        [index]: {
          ...prev[index],
          duration: undefined,
        },
      };
    });
  };

  const removeExperience = (index: number) => {
    setExperiences((prev) => prev.filter((_, i) => i !== index));
    setExpErrors({});
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20';

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        <DialogHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
              <Settings01Icon size={18} />
            </div>
            <div>
              <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                {isOnboarding ? 'Complete Your Profile' : 'Edit Profile'}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Update your focus, skills, and experience.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col flex-1 min-h-0 overflow-hidden"
        >
          <div className="p-6 overflow-y-auto flex-1 space-y-6">
            {submitError || mutation.isError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>
                  {submitError ||
                    'Could not save profile. Check your inputs and try again.'}
                </span>
              </div>
            ) : null}

            {/* 01 · Identity Section */}
            <section ref={identitySectionRef} className="space-y-3.5 scroll-mt-4">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                01 · Profile &amp; Focus
              </h3>

              <div>
                <label
                  htmlFor="profile-work-domain"
                  className="block text-xs font-medium text-muted-foreground mb-1"
                >
                  Specialization / Role Title
                </label>
                <input
                  id="profile-work-domain"
                  type="text"
                  value={workDomain}
                  onChange={(e) => setWorkDomain(e.target.value)}
                  placeholder="e.g. Red Team Research, SOC Analyst, Cloud Security"
                  className={inputClass}
                  maxLength={100}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="profile-bio"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Bio
                  </label>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {bio.length}/400
                  </span>
                </div>
                <textarea
                  id="profile-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Concise summary of your security research, CTF specialties, or engineering focus…"
                  className={`${inputClass} resize-none`}
                  rows={3}
                  maxLength={400}
                />
              </div>

              {/* Progressive Disclosure for Optional Polygon Amoy Wallet */}
              <details
                open={walletOpen}
                onToggle={(e) =>
                  setWalletOpen((e.currentTarget as HTMLDetailsElement).open)
                }
                className="rounded-xl border border-border bg-secondary/25 px-3.5 py-2.5"
              >
                <summary className="flex min-h-[28px] cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-muted-foreground hover-fine:hover:text-foreground">
                  <span className="inline-flex items-center gap-2">
                    <Wallet size={14} className="text-[#FF5400]" aria-hidden="true" />
                    <span>Optional · Polygon Amoy wallet address</span>
                    {walletAddress.trim() ? (
                      <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[10px] text-foreground">
                        Configured
                      </span>
                    ) : null}
                  </span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={cn(
                      'transition-transform duration-150',
                      walletOpen && 'rotate-180',
                    )}
                  />
                </summary>

                <div className="mt-3 space-y-2 border-t border-border/70 pt-3">
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Skip this if you don&apos;t use a crypto wallet — proofs still verify on-chain.
                  </p>
                  <label
                    htmlFor="profile-wallet-address"
                    className="block text-xs font-medium text-muted-foreground"
                  >
                    Polygon Amoy Wallet Address (Optional)
                  </label>
                  <input
                    id="profile-wallet-address"
                    type="text"
                    value={walletAddress}
                    onChange={(e) => {
                      setWalletAddress(e.target.value);
                      if (walletError) setWalletError(null);
                    }}
                    onBlur={() => setWalletError(validateWallet(walletAddress))}
                    aria-invalid={Boolean(walletError) || undefined}
                    placeholder="0x…"
                    className={cn(
                      inputClass,
                      'font-mono text-xs',
                      walletError && 'border-house-red focus:border-house-red',
                    )}
                    maxLength={42}
                  />
                  {walletError ? (
                    <p className="text-xs font-medium text-house-red">
                      {walletError}
                    </p>
                  ) : null}
                </div>
              </details>
            </section>

            <hr className="border-border" />

            {/* 02 · Skills Section */}
            <section ref={skillsSectionRef} className="space-y-3 scroll-mt-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="profile-skills-input"
                  className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  02 · Skills &amp; tools
                </label>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {skills.length} / 20 skills
                </span>
              </div>

              <SkillsToolsCombobox
                value={skills}
                onChange={setSkills}
                house={house}
                max={20}
                inputRef={skillsInputRef}
                inputId="profile-skills-input"
              />
            </section>

            <hr className="border-border" />

            {/* 03 · Work Experience Section */}
            <section
              ref={experienceSectionRef}
              className="space-y-3.5 scroll-mt-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  03 · Roles, Labs &amp; Internships
                </h3>
                <button
                  ref={addExpBtnRef}
                  type="button"
                  onClick={addExperience}
                  disabled={experiences.length >= 20}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary disabled:opacity-45 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Add entry</span>
                </button>
              </div>

              {experiences.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-secondary/25 p-5 text-center space-y-2.5">
                  <p className="text-xs text-muted-foreground">
                    Add internships, CTF team roles, lab assistantships, or major security projects.
                  </p>
                  <button
                    type="button"
                    onClick={addExperience}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400] cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Add your first role</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {experiences.map((exp, index) => {
                    const cardErrors = expErrors[index] ?? {};
                    return (
                      <div
                        key={exp.id ?? index}
                        className="relative rounded-2xl border border-border bg-secondary/25 p-4 space-y-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Entry {index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeExperience(index)}
                            aria-label={`Remove experience ${index + 1}`}
                            className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-rose-500/10 hover-fine:hover:text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor={`exp-${index}-company`}
                              className="block text-[11px] font-medium text-muted-foreground mb-1"
                            >
                              Organization / Team *
                            </label>
                            <input
                              ref={index === 0 ? firstExpCompanyRef : undefined}
                              id={`exp-${index}-company`}
                              type="text"
                              value={exp.company}
                              onChange={(e) =>
                                updateExperience(index, 'company', e.target.value)
                              }
                              onBlur={() =>
                                handleExperienceBlur(index, 'company')
                              }
                              aria-invalid={Boolean(cardErrors.company) || undefined}
                              placeholder="e.g. SECE Cyber Lab, CrowdStrike"
                              maxLength={200}
                              className={cn(
                                inputClass,
                                cardErrors.company &&
                                  'border-house-red focus:border-house-red',
                              )}
                            />
                            {cardErrors.company ? (
                              <p className="mt-1 text-xs font-medium text-house-red">
                                {cardErrors.company}
                              </p>
                            ) : null}
                          </div>

                          <div>
                            <label
                              htmlFor={`exp-${index}-role`}
                              className="block text-[11px] font-medium text-muted-foreground mb-1"
                            >
                              Role / Title *
                            </label>
                            <input
                              id={`exp-${index}-role`}
                              type="text"
                              value={exp.role}
                              onChange={(e) =>
                                updateExperience(index, 'role', e.target.value)
                              }
                              onBlur={() => handleExperienceBlur(index, 'role')}
                              aria-invalid={Boolean(cardErrors.role) || undefined}
                              placeholder="e.g. Security Research Intern"
                              maxLength={200}
                              className={cn(
                                inputClass,
                                cardErrors.role &&
                                  'border-house-red focus:border-house-red',
                              )}
                            />
                            {cardErrors.role ? (
                              <p className="mt-1 text-xs font-medium text-house-red">
                                {cardErrors.role}
                              </p>
                            ) : null}
                          </div>

                          <div className="sm:col-span-2">
                            <ExperienceDurationPicker
                              idPrefix={`exp-${index}`}
                              duration={exp.duration}
                              isCurrent={exp.isCurrent}
                              onChange={(nextDuration, nextCurrent) =>
                                updateExperienceDuration(
                                  index,
                                  nextDuration,
                                  nextCurrent,
                                )
                              }
                              onBlur={() =>
                                handleExperienceBlur(index, 'duration')
                              }
                              error={cardErrors.duration}
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`exp-${index}-description`}
                              className="block text-[11px] font-medium text-muted-foreground mb-1"
                            >
                              Key Outcomes (Optional)
                            </label>
                            <textarea
                              id={`exp-${index}-description`}
                              value={exp.description}
                              onChange={(e) =>
                                updateExperience(
                                  index,
                                  'description',
                                  e.target.value,
                                )
                              }
                              placeholder="Scope, vulnerabilities uncovered, or systems hardened…"
                              className={`${inputClass} resize-none`}
                              rows={2}
                              maxLength={2000}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <div className="px-6 py-4 border-t border-border bg-secondary/35 flex justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="h-9 rounded-full bg-[#FF5400] px-5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:opacity-50 cursor-pointer"
            >
              {mutation.isPending ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
