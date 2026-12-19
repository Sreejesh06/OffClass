import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { AccountLinker } from './AccountLinker';
import { Layers01Icon } from '@/components/icons/huge';

export interface IntegrationsModalProps {
  onClose: () => void;
  initialPlatform?: string;
}

export function IntegrationsModal({
  onClose,
  initialPlatform,
}: IntegrationsModalProps) {
  const [activePlatform, setActivePlatform] = useState<string>(
    initialPlatform?.toUpperCase() || 'GITHUB',
  );
  const [syncedPlatforms, setSyncedPlatforms] = useState<string[]>([]);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        <DialogHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
          <div className="flex items-center justify-between gap-3 pr-6">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
                <Layers01Icon size={18} />
              </div>
              <div>
                <DialogTitle className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                  Linked Platforms
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground mt-0.5">
                  Link coding and security accounts to show stats on your profile.
                </DialogDescription>
              </div>
            </div>

            <span className="hidden sm:inline-flex shrink-0 items-center rounded-full border border-border bg-secondary px-3 py-1 font-mono text-xs font-semibold text-foreground tabular-nums">
              {syncedPlatforms.length} / 5 linked
            </span>
          </div>
        </DialogHeader>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Platforms
            </span>
            <span className="sm:hidden font-mono text-[11px] text-muted-foreground tabular-nums">
              {syncedPlatforms.length} / 5 linked
            </span>
          </div>

          <AccountLinker
            activePlatform={activePlatform}
            initialPlatform={initialPlatform}
            onSelectPlatform={setActivePlatform}
            onSyncedPlatformsChange={setSyncedPlatforms}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
