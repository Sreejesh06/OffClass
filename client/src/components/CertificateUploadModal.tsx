import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { CertificateUpload } from './CertificateUpload';
import { FileCheckIcon } from '@/components/icons/huge';

export interface CertificateUploadModalProps {
  onClose: () => void;
}

export function CertificateUploadModal({
  onClose,
}: CertificateUploadModalProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        <DialogHeader className="px-6 py-4 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <FileCheckIcon size={18} />
            </div>
            <div>
              <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                Upload Certificate
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Faculty review uploaded certificates before they appear on your profile and award points.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto">
          <CertificateUpload onClose={onClose} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
