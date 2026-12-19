import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { Plus, Search, Sparkles, X } from 'lucide-react';
import { HOUSE_PALETTE, type HouseUpperKey } from '@/lib/houses';
import { cn } from '@/lib/cn';

export interface SkillsToolsComboboxProps {
  value: string[];
  onChange: (next: string[]) => void;
  house?: HouseUpperKey | null;
  max?: number;
  inputRef?: RefObject<HTMLInputElement | null>;
  inputId?: string;
}

interface CatalogGroup {
  id: string;
  label: string;
  items: readonly string[];
}

const BASE_CATALOG: readonly CatalogGroup[] = [
  {
    id: 'red',
    label: 'Offensive / Red',
    items: [
      'Burp Suite',
      'Nmap',
      'Metasploit',
      'Pwntools',
      'BloodHound',
      'Ghidra',
      'ffuf',
      'SQLmap',
      'Active Directory',
      'Web Exploitation',
      'Binary Exploitation',
    ],
  },
  {
    id: 'blue',
    label: 'Defensive / Blue',
    items: [
      'Wazuh',
      'Wireshark',
      'Splunk',
      'SIEM',
      'Sigma',
      'YARA',
      'Volatility',
      'Zeek',
      'Incident Response',
      'Digital Forensics',
      'Threat Hunting',
      'Malware Analysis',
    ],
  },
  {
    id: 'green',
    label: 'Systems & DevSecOps / Green',
    items: [
      'Docker',
      'Kubernetes',
      'Semgrep',
      'GitHub Actions',
      'Linux',
      'OpenSSL',
      'Cryptography',
      'AppSec',
      'Cloud Security',
      'IoT Security',
    ],
  },
  {
    id: 'purple',
    label: 'Intel & GRC / Purple',
    items: [
      'MISP',
      'Maltego',
      'OSINT',
      'MITRE ATT&CK',
      'ISO 27001',
      'NIST CSF',
      'Threat Intelligence',
      'Risk Assessment',
    ],
  },
  {
    id: 'dev',
    label: 'Languages & Dev',
    items: [
      'Python',
      'C',
      'C++',
      'Rust',
      'Go',
      'Bash',
      'TypeScript',
      'JavaScript',
      'React',
      'Node.js',
      'SQL',
      'Git',
    ],
  },
];

const HOUSE_CORE_EXPANSIONS: Record<string, readonly string[]> = {
  'Wazuh / SIEM': ['Wazuh', 'SIEM'],
  'Sigma / YARA': ['Sigma', 'YARA'],
  'Docker / K8s': ['Docker', 'Kubernetes'],
  'Rust / Go': ['Rust', 'Go'],
  'Maltego / OSINT': ['Maltego', 'OSINT'],
};

const HOUSE_EXTRA_RECOMMENDED: Record<HouseUpperKey, readonly string[]> = {
  RED: ['Ghidra', 'ffuf', 'Active Directory', 'Python'],
  BLUE: ['Splunk', 'Incident Response', 'Digital Forensics', 'Linux'],
  GREEN: ['Linux', 'AppSec', 'Cloud Security', 'Python'],
  PURPLE: ['Threat Intelligence', 'Risk Assessment', 'Python', 'OSINT'],
};

const CANONICAL_MAP: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  for (const group of BASE_CATALOG) {
    for (const item of group.items) {
      map.set(item.toLowerCase(), item);
    }
  }
  return map;
})();

function canonicalizeSkill(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return CANONICAL_MAP.get(trimmed.toLowerCase()) ?? trimmed;
}

function getHouseRecommendedTools(house?: HouseUpperKey | null): string[] {
  if (!house) {
    return [
      'Python',
      'Linux',
      'Burp Suite',
      'Wireshark',
      'Docker',
      'Nmap',
      'Git',
      'OSINT',
    ];
  }
  const palette = HOUSE_PALETTE[house];
  const result: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: string) => {
    const canon = canonicalizeSkill(item);
    const key = canon.toLowerCase();
    if (canon && !seen.has(key)) {
      seen.add(key);
      result.push(canon);
    }
  };

  for (const rawTool of palette.coreTools) {
    const expanded = HOUSE_CORE_EXPANSIONS[rawTool];
    if (expanded) {
      expanded.forEach(pushUnique);
    } else {
      pushUnique(rawTool);
    }
  }

  for (const extra of HOUSE_EXTRA_RECOMMENDED[house]) {
    pushUnique(extra);
  }

  return result;
}

interface FlatOption {
  id: string;
  label: string;
  groupId: string;
  groupLabel: string;
  isCustom?: boolean;
}

export function SkillsToolsCombobox({
  value,
  onChange,
  house,
  max = 20,
  inputRef: externalInputRef,
  inputId,
}: SkillsToolsComboboxProps) {
  const generatedId = useId();
  const resolvedInputId = inputId ?? `skills-combobox-${generatedId}`;
  const listboxId = `skills-listbox-${generatedId}`;
  const internalInputRef = useRef<HTMLInputElement>(null);
  const inputRef = externalInputRef ?? internalInputRef;
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingDeleteIndex, setPendingDeleteIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedLowerSet = useMemo(
    () => new Set(value.map((s) => s.toLowerCase())),
    [value],
  );

  const houseRecommended = useMemo(
    () => getHouseRecommendedTools(house),
    [house],
  );

  const catalogGroups = useMemo<CatalogGroup[]>(() => {
    const houseName = house ? HOUSE_PALETTE[house].name : null;
    const recommendedSet = new Set(houseRecommended.map((s) => s.toLowerCase()));
    const groups: CatalogGroup[] = [];

    if (houseName) {
      groups.push({
        id: 'recommended',
        label: `Recommended for ${houseName}`,
        items: houseRecommended,
      });
    }

    for (const group of BASE_CATALOG) {
      const deduped = houseName
        ? group.items.filter((item) => !recommendedSet.has(item.toLowerCase()))
        : group.items;
      if (deduped.length > 0) {
        groups.push({
          id: group.id,
          label: group.label,
          items: deduped,
        });
      }
    }

    return groups;
  }, [house, houseRecommended]);

  const { groupedOptions, flatOptions } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups: { id: string; label: string; options: FlatOption[] }[] = [];
    const flat: FlatOption[] = [];

    let exactMatchFound = false;

    for (const group of catalogGroups) {
      const matching: FlatOption[] = [];
      for (const item of group.items) {
        const lower = item.toLowerCase();
        if (selectedLowerSet.has(lower)) continue;
        if (q && !lower.includes(q)) continue;
        if (q && lower === q) exactMatchFound = true;
        const opt: FlatOption = {
          id: `${listboxId}-opt-${flat.length}`,
          label: item,
          groupId: group.id,
          groupLabel: group.label,
        };
        matching.push(opt);
        flat.push(opt);
      }
      if (matching.length > 0) {
        groups.push({ id: group.id, label: group.label, options: matching });
      }
    }

    const trimmedQuery = query.trim().replace(/\s+/g, ' ');
    if (
      trimmedQuery.length > 0 &&
      trimmedQuery.length <= 60 &&
      !exactMatchFound &&
      !selectedLowerSet.has(trimmedQuery.toLowerCase())
    ) {
      const customOpt: FlatOption = {
        id: `${listboxId}-opt-custom`,
        label: canonicalizeSkill(trimmedQuery),
        groupId: 'custom',
        groupLabel: 'Custom tool or skill',
        isCustom: true,
      };
      groups.push({
        id: 'custom',
        label: 'Custom',
        options: [customOpt],
      });
      flat.push(customOpt);
    }

    return { groupedOptions: groups, flatOptions: flat };
  }, [catalogGroups, listboxId, query, selectedLowerSet]);

  const quickPicks = useMemo(() => {
    const picks: string[] = [];
    const seen = new Set<string>(selectedLowerSet);

    const addPool = (pool: readonly string[]) => {
      for (const item of pool) {
        if (picks.length >= 8) break;
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          picks.push(item);
        }
      }
    };

    addPool(houseRecommended);
    for (const group of BASE_CATALOG) {
      addPool(group.items);
      if (picks.length >= 8) break;
    }

    return picks;
  }, [houseRecommended, selectedLowerSet]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, flatOptions.length]);

  useEffect(() => {
    const handlePointerDownOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setPendingDeleteIndex(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDownOutside);
    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
    };
  }, []);

  const addSkills = (rawItems: string[]) => {
    if (value.length >= max) {
      setNotice(`Limit reached: you can list up to ${max} skills.`);
      return;
    }

    const next = [...value];
    const existing = new Set(value.map((s) => s.toLowerCase()));
    let duplicateHit: string | null = null;
    let tooLongHit = false;
    let hitMax = false;

    for (const raw of rawItems) {
      const canon = canonicalizeSkill(raw);
      if (!canon) continue;
      if (canon.length > 60) {
        tooLongHit = true;
        continue;
      }
      const key = canon.toLowerCase();
      if (existing.has(key)) {
        duplicateHit = canon;
        continue;
      }
      if (next.length >= max) {
        hitMax = true;
        break;
      }
      existing.add(key);
      next.push(canon);
    }

    if (next.length !== value.length) {
      onChange(next);
      setPendingDeleteIndex(null);
    }

    if (hitMax) {
      setNotice(`Added up to the ${max}-skill limit.`);
    } else if (tooLongHit) {
      setNotice('Each skill must be 60 characters or fewer.');
    } else if (duplicateHit && next.length === value.length) {
      setNotice(`"${duplicateHit}" is already in your skills.`);
    } else {
      setNotice(null);
    }
  };

  const handleSelectOption = (label: string) => {
    addSkills([label]);
    setQuery('');
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const removeSkillAt = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
    setPendingDeleteIndex(null);
    setNotice(null);
  };

  const handleInputChange = (nextRaw: string) => {
    setPendingDeleteIndex(null);
    setNotice(null);

    if (nextRaw.includes(',')) {
      const parts = nextRaw.split(',');
      const trailing = parts.pop() ?? '';
      const toCommit = parts.map((p) => p.trim()).filter(Boolean);
      if (toCommit.length > 0) {
        addSkills(toCommit);
      }
      setQuery(trailing);
      setIsOpen(true);
      return;
    }

    setQuery(nextRaw);
    setIsOpen(true);
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted.includes(',') || pasted.includes('\n')) {
      e.preventDefault();
      const tokens = pasted
        .split(/[,\n]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      if (tokens.length > 0) {
        addSkills(tokens);
        setQuery('');
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(0);
      } else if (flatOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatOptions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(Math.max(0, flatOptions.length - 1));
      } else if (flatOptions.length > 0) {
        setActiveIndex(
          (prev) => (prev - 1 + flatOptions.length) % flatOptions.length,
        );
      }
      return;
    }

    if (e.key === 'Enter') {
      if (isOpen && flatOptions[activeIndex]) {
        e.preventDefault();
        handleSelectOption(flatOptions[activeIndex]!.label);
        return;
      }
      if (query.trim()) {
        e.preventDefault();
        handleSelectOption(query.trim());
      }
      return;
    }

    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
      setPendingDeleteIndex(null);
      return;
    }

    if (e.key === 'Backspace' && query === '' && value.length > 0) {
      e.preventDefault();
      const lastIdx = value.length - 1;
      if (pendingDeleteIndex === lastIdx) {
        removeSkillAt(lastIdx);
      } else {
        setPendingDeleteIndex(lastIdx);
      }
      return;
    }

    if (pendingDeleteIndex !== null) {
      setPendingDeleteIndex(null);
    }
  };

  const isAtLimit = value.length >= max;
  const activeOption = isOpen ? flatOptions[activeIndex] : undefined;

  return (
    <div ref={containerRef} className="space-y-3">
      {/* Combobox Input + Dropdown */}
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              ref={inputRef}
              id={resolvedInputId}
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={activeOption?.id}
              value={query}
              onChange={(e) => handleInputChange(e.target.value)}
              onFocus={() => {
                if (!isAtLimit) setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={isAtLimit}
              maxLength={60}
              placeholder={
                isAtLimit
                  ? `Maximum ${max} skills added`
                  : 'Search tools or type custom (comma to add multiple)…'
              }
              className="w-full rounded-xl border border-border bg-background pl-9 pr-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 disabled:cursor-not-allowed disabled:opacity-55"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (query.trim()) {
                handleSelectOption(query.trim());
              }
            }}
            disabled={isAtLimit || !query.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-[#0A0A0A] px-3.5 text-xs font-semibold text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <Plus size={14} />
            <span>Add</span>
          </button>
        </div>

        {/* Grouped Dropdown Listbox */}
        {isOpen && !isAtLimit && groupedOptions.length > 0 ? (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Skills and tools suggestions"
            className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
          >
            {groupedOptions.map((group) => (
              <div key={group.id} className="mb-1.5 last:mb-0">
                <div className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.options.map((opt) => {
                    const flatIdx = flatOptions.findIndex((f) => f.id === opt.id);
                    const isActive = flatIdx === activeIndex;
                    return (
                      <button
                        key={opt.id}
                        id={opt.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectOption(opt.label);
                        }}
                        className={cn(
                          'flex min-h-[34px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors duration-100 cursor-pointer',
                          isActive
                            ? 'bg-[#FF5400]/12 text-foreground'
                            : 'text-foreground/90 hover:bg-secondary/70',
                        )}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {opt.isCustom ? (
                            <>
                              <Plus size={13} className="shrink-0 text-[#FF5400]" />
                              <span>
                                Add &ldquo;
                                <strong className="font-semibold">
                                  {opt.label}
                                </strong>
                                &rdquo;
                              </span>
                            </>
                          ) : (
                            <span>{opt.label}</span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {opt.isCustom ? 'Custom' : 'Enter ↵'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Inline Feedback Notice (duplicate or limit) */}
      {notice ? (
        <p role="status" className="text-xs font-medium text-[#C2410C] dark:text-[#FF7A38]">
          {notice}
        </p>
      ) : null}

      {/* 1-Click Quick-Pick Row */}
      {!isAtLimit && quickPicks.length > 0 ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Sparkles size={12} className="text-[#FF5400]" aria-hidden="true" />
            <span>
              {house
                ? `Quick picks for ${HOUSE_PALETTE[house].name}`
                : 'Quick picks'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickPicks.map((tool) => (
              <button
                key={tool}
                type="button"
                onClick={() => handleSelectOption(tool)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-dashed border-border bg-secondary/40 px-3 py-1 text-xs font-medium text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-[#FF5400]/10 hover-fine:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 cursor-pointer"
              >
                <Plus size={12} className="text-[#FF5400]" aria-hidden="true" />
                <span>{tool}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Selected Chips */}
      {value.length > 0 ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            {value.map((skill, index) => {
              const isMarkedForDelete = pendingDeleteIndex === index;
              return (
                <span
                  key={`${skill}-${index}`}
                  className={cn(
                    'inline-flex min-h-[32px] items-center gap-1 rounded-full border pl-3 pr-1 py-0.5 text-xs font-medium transition-colors duration-150',
                    isMarkedForDelete
                      ? 'border-house-red bg-house-red/12 text-house-red ring-2 ring-house-red/25'
                      : 'border-border bg-secondary text-foreground',
                  )}
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => removeSkillAt(index)}
                    aria-label={`Remove ${skill}`}
                    className={cn(
                      'inline-flex size-7 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/50 cursor-pointer',
                      isMarkedForDelete
                        ? 'text-house-red hover:bg-house-red/20'
                        : 'text-muted-foreground hover-fine:hover:bg-house-red/12 hover-fine:hover:text-house-red',
                    )}
                  >
                    <X size={13} />
                  </button>
                </span>
              );
            })}
          </div>
          {pendingDeleteIndex !== null ? (
            <p className="text-[11px] text-house-red">
              Press Backspace again to remove &ldquo;{value[pendingDeleteIndex]}&rdquo;.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          No skills selected yet. Click a quick pick above or search to add your stack.
        </p>
      )}
    </div>
  );
}
