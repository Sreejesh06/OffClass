import { useState, useRef, type ChangeEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { UserIcon } from '@/components/icons/huge';
import { api } from '../lib/api';
import { cn } from '@/lib/cn';

export interface AvatarModalProps {
  currentAvatar: string | null;
  onClose: () => void;
}

const AVATAR_SEEDS = ['Felix', 'Aneka', 'Oliver', 'Zoe', 'Leo', 'Mia', 'Noah', 'Ava'];

export function AvatarModal({ currentAvatar, onClose }: AvatarModalProps) {
  const [selected, setSelected] = useState<string | null>(currentAvatar);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (avatar: string) => {
      await api.patch('/users/me/avatar', { avatar });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      onClose();
    },
  });

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 150;
        const width = img.width;
        const height = img.height;

        const minDim = Math.min(width, height);
        const sx = (width - minDim) / 2;
        const sy = (height - minDim) / 2;

        canvas.width = MAX_SIZE;
        canvas.height = MAX_SIZE;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, MAX_SIZE, MAX_SIZE);
          const base64Str = canvas.toDataURL('image/jpeg', 0.8);
          setSelected(base64Str);
        }
        setIsProcessing(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const isBase64 = selected?.startsWith('data:image');

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border">
        <DialogHeader className="px-6 py-4 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 text-[#FF5400]">
              <UserIcon size={18} />
            </div>
            <div>
              <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                Operative Avatar
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Upload a custom square portrait or choose a department avatar seed.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto space-y-5">
          <div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="w-full rounded-xl border-2 border-dashed border-border bg-secondary/25 py-3 px-4 text-xs font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400] hover-fine:hover:text-[#FF5400] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload size={16} />
              <span>{isProcessing ? 'Cropping portrait…' : 'Upload custom photo'}</span>
            </button>

            {isBase64 ? (
              <div className="mt-4 flex flex-col items-center">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-2">
                  Selected Portrait
                </span>
                <div className="relative size-20 rounded-full overflow-hidden border-2 border-[#FF5400]">
                  <img
                    src={selected || undefined}
                    alt="Custom avatar"
                    className="size-full object-cover"
                  />
                  <span className="absolute bottom-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-[#FF5400] text-white">
                    <Check size={11} strokeWidth={2.8} />
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2.5">
              Or Select Preset Seed
            </p>
            <div className="grid grid-cols-4 gap-3">
              {AVATAR_SEEDS.map((seed) => {
                const isSelected = selected === seed;
                return (
                  <button
                    key={seed}
                    type="button"
                    onClick={() => setSelected(seed)}
                    className={cn(
                      'relative overflow-hidden rounded-2xl border-2 p-1.5 cursor-pointer transition-[transform,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]',
                      isSelected
                        ? 'border-[#FF5400] bg-[#FF5400]/[0.06]'
                        : 'border-border bg-secondary/35 hover-fine:hover:border-foreground/30',
                    )}
                  >
                    <div className="aspect-square overflow-hidden rounded-xl">
                      <img
                        src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}&backgroundColor=transparent`}
                        alt={seed}
                        className="size-full object-cover"
                      />
                    </div>
                    {isSelected ? (
                      <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-[#FF5400] text-white">
                        <Check size={10} strokeWidth={2.8} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-secondary/35 border-t border-border flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (selected) mutation.mutate(selected);
            }}
            disabled={!selected || selected === currentAvatar || mutation.isPending}
            className="h-9 rounded-full bg-[#FF5400] px-5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {mutation.isPending ? 'Saving…' : 'Save avatar'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
