import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { AlertCircle, Plus, Trash2, X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Settings01Icon } from '@/components/icons/huge';
import { api } from '../lib/api';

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

export interface ProfileEditorModalProps {
  initialData: ProfileEditorInitialData;
  onClose: () => void;
  isOnboarding?: boolean;
}

export function ProfileEditorModal({
  initialData,
  onClose,
  isOnboarding = false,
}: ProfileEditorModalProps) {
  const queryClient = useQueryClient();
  const [bio, setBio] = useState(initialData.bio || '');
  const [workDomain, setWorkDomain] = useState(initialData.workDomain || '');
  const [walletAddress, setWalletAddress] = useState(initialData.walletAddress || '');
  const [skills, setSkills] = useState<string[]>(initialData.skills || []);
  const [newSkill, setNewSkill] = useState('');
  const [experiences, setExperiences] = useState<WorkExperience[]>(
    initialData.workExperiences || [],
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const trimmedWallet = walletAddress.trim();
      if (trimmedWallet && !/^0x[a-fA-F0-9]{40}$/.test(trimmedWallet)) {
        throw new Error(
          'Wallet address must be a valid 42-character EVM address starting with 0x (or leave blank).',
        );
      }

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
          description: e.description?.trim() || null,
        })),
      });
    },
    onSuccess: () => {
      setValidationError(null);
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      onClose();
    },
    onError: (err: unknown) => {
      const maybeAxios = err as {
        response?: { data?: { error?: string } };
        message?: string;
      };
      setValidationError(
        maybeAxios.response?.data?.error ||
          maybeAxios.message ||
          'Failed to save profile changes. Please check your inputs and try again.',
      );
    },
  });

  const handleAddSkill = (e: KeyboardEvent<HTMLInputElement> | MouseEvent<HTMLButtonElement>) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const trimmed = newSkill.trim();
    if (trimmed && !skills.includes(trimmed) && skills.length < 20) {
      setSkills([...skills, trimmed]);
      setNewSkill('');
    }
  };

  const removeSkill = (index: number) => {
    setSkills(skills.filter((_, i) => i !== index));
  };

  const addExperience = () => {
    setExperiences([
      ...experiences,
      { company: '', role: '', duration: '', description: '', isCurrent: false },
    ]);
  };

  const updateExperience = <K extends keyof WorkExperience>(
    index: number,
    field: K,
    value: WorkExperience[K],
  ) => {
    const updated = [...experiences];
    const current = updated[index];
    if (!current) return;
    updated[index] = { ...current, [field]: value };
    setExperiences(updated);
  };

  const removeExperience = (index: number) => {
    setExperiences(experiences.filter((_, i) => i !== index));
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        <DialogHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
              <Settings01Icon size={18} />
            </div>
            <div>
              <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                {isOnboarding ? 'Complete Your Dossier' : 'Edit Operative Dossier'}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Configure your specialization focus, technical skills, and work history.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {validationError || mutation.isError ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>
                {validationError ||
                  'Failed to save profile changes. Please check your inputs and try again.'}
              </span>
            </div>
          ) : null}

          {/* Identity Section */}
          <section className="space-y-3.5">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              01 · Identity &amp; Specialization Focus
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Specialization / Role Title
                </label>
                <input
                  type="text"
                  value={workDomain}
                  onChange={(e) => setWorkDomain(e.target.value)}
                  placeholder="e.g. Red Team Research, Cloud Security"
                  className={inputClass}
                  maxLength={100}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Wallet Address (Polygon Amoy Optional)
                </label>
                <input
                  type="text"
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                  placeholder="0x…"
                  className={`${inputClass} font-mono text-xs`}
                  maxLength={42}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Dossier Summary (Bio)
                </label>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {bio.length}/400
                </span>
              </div>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Concise summary of your security research, CTF specialties, or engineering focus…"
                className={`${inputClass} resize-none`}
                rows={3}
                maxLength={400}
              />
            </div>
          </section>

          <hr className="border-border" />

          {/* Skills Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                02 · Technical Arsenal
              </h3>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {skills.length} / 20 skills
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={handleAddSkill}
                placeholder="Type a tool or skill and press Enter (e.g. Burp Suite, Rust, Ghidra)"
                className={`${inputClass} flex-1`}
                disabled={skills.length >= 20}
              />
              <button
                type="button"
                onClick={handleAddSkill}
                disabled={skills.length >= 20 || !newSkill.trim()}
                className="h-10 shrink-0 rounded-xl bg-[#0A0A0A] px-4 text-xs font-semibold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-45 cursor-pointer"
              >
                Add
              </button>
            </div>

            {skills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill, index) => (
                  <span
                    key={`${skill}-${index}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-foreground"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => removeSkill(index)}
                      aria-label={`Remove ${skill}`}
                      className="text-muted-foreground transition-colors duration-150 hover-fine:hover:text-rose-500 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No technical skills listed yet.
              </p>
            )}
          </section>

          <hr className="border-border" />

          {/* Work Experience Section */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                03 · Roles, Labs &amp; Internships
              </h3>
              <button
                type="button"
                onClick={addExperience}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary cursor-pointer"
              >
                <Plus size={13} />
                <span>Add entry</span>
              </button>
            </div>

            {experiences.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-secondary/25 p-5 text-center text-xs text-muted-foreground">
                Add internships, CTF team roles, lab assistantships, or major security projects.
              </div>
            ) : (
              <div className="space-y-3">
                {experiences.map((exp, index) => (
                  <div
                    key={exp.id ?? index}
                    className="relative rounded-2xl border border-border bg-secondary/25 p-4 space-y-3"
                  >
                    <button
                      type="button"
                      onClick={() => removeExperience(index)}
                      aria-label="Remove experience"
                      className="absolute top-3 right-3 rounded-lg p-1.5 text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-rose-500/10 hover-fine:hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pr-7">
                      <div>
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Organization / Team
                        </label>
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) =>
                            updateExperience(index, 'company', e.target.value)
                          }
                          placeholder="e.g. SECE Cyber Lab, CrowdStrike"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Role / Title
                        </label>
                        <input
                          type="text"
                          value={exp.role}
                          onChange={(e) =>
                            updateExperience(index, 'role', e.target.value)
                          }
                          placeholder="e.g. Security Research Intern"
                          className={inputClass}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Duration
                        </label>
                        <input
                          type="text"
                          value={exp.duration}
                          onChange={(e) =>
                            updateExperience(index, 'duration', e.target.value)
                          }
                          placeholder="e.g. May 2026 – Present"
                          className={inputClass}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Key Outcomes (Optional)
                        </label>
                        <textarea
                          value={exp.description}
                          onChange={(e) =>
                            updateExperience(index, 'description', e.target.value)
                          }
                          placeholder="Scope, vulnerabilities uncovered, or systems hardened…"
                          className={`${inputClass} resize-none`}
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>
                ))}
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
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="h-9 rounded-full bg-[#FF5400] px-5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:opacity-50 cursor-pointer"
          >
            {mutation.isPending ? 'Saving…' : 'Save dossier'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
