import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

const COST_PRESETS = [100, 250, 500, 1000] as const;

export interface EditablePerk {
  id: string;
  name: string;
  description: string;
  cost: number;
  quantityRemaining: number | null;
  isActive?: boolean;
}

export interface ManagePerkModalProps {
  isOpen: boolean;
  onClose: () => void;
  perk?: EditablePerk | null;
}

function ManagePerkForm({
  perk,
  onClose,
}: {
  perk?: EditablePerk | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(perk?.name ?? '');
  const [description, setDescription] = useState(perk?.description ?? '');
  const [cost, setCost] = useState(perk ? perk.cost.toString() : '');
  const [isUnlimited, setIsUnlimited] = useState(
    perk ? perk.quantityRemaining === null : true,
  );
  const [quantity, setQuantity] = useState(
    perk && perk.quantityRemaining !== null
      ? perk.quantityRemaining.toString()
      : '',
  );
  const [isActive, setIsActive] = useState(perk?.isActive ?? true);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    description?: string;
    cost?: string;
    quantity?: string;
  }>({});
  const quantityInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      description: string;
      cost: number;
      quantityRemaining: number | null;
      isActive: boolean;
    }) => {
      if (perk) {
        return api.put(`/perks/${perk.id}`, payload);
      }
      return api.post('/perks', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['perks'] });
      onClose();
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errors: typeof fieldErrors = {};

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const parsedCost = Number(cost);

    if (!trimmedName) {
      errors.name = 'Enter a perk title students will recognize.';
    }
    if (!trimmedDescription) {
      errors.description = 'Add brief fulfillment details or approval rules.';
    }
    if (
      cost.trim() === '' ||
      !Number.isFinite(parsedCost) ||
      !Number.isInteger(parsedCost) ||
      parsedCost < 0
    ) {
      errors.cost = 'Enter a whole number of points (0 or more).';
    }

    let parsedQuantity: number | null = null;
    if (!isUnlimited) {
      const q = Number(quantity);
      if (
        quantity.trim() === '' ||
        !Number.isFinite(q) ||
        !Number.isInteger(q) ||
        q < 0
      ) {
        errors.quantity = 'Enter a whole number stock limit, or check Unlimited stock.';
      } else {
        parsedQuantity = q;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    mutation.mutate({
      name: trimmedName,
      description: trimmedDescription,
      cost: parsedCost,
      quantityRemaining: parsedQuantity,
      isActive,
    });
  };

  const apiError =
    (mutation.error as { response?: { data?: { error?: string } } } | null)?.response?.data?.error ||
    'Could not save perk. Check the fields and try again.';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {mutation.isError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{apiError}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="perk-name">
          Perk title <span className="text-[#FF5400]">*</span>
        </Label>
        <Input
          id="perk-name"
          placeholder="e.g. On-Duty (OD) Academic Pass, CTF Priority Slot"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
          }}
          aria-invalid={Boolean(fieldErrors.name) || undefined}
          required
        />
        {fieldErrors.name ? (
          <p className="text-xs font-medium text-destructive">{fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="perk-description">
          Fulfillment details <span className="text-[#FF5400]">*</span>
        </Label>
        <Textarea
          id="perk-description"
          placeholder="Explain what students receive and any approval rules…"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (fieldErrors.description) {
              setFieldErrors((prev) => ({ ...prev, description: undefined }));
            }
          }}
          aria-invalid={Boolean(fieldErrors.description) || undefined}
          rows={3}
          required
        />
        {fieldErrors.description ? (
          <p className="text-xs font-medium text-destructive">{fieldErrors.description}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="perk-cost">
          Cost (points) <span className="text-[#FF5400]">*</span>
        </Label>
        <Input
          id="perk-cost"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          placeholder="500"
          value={cost}
          onChange={(e) => {
            setCost(e.target.value);
            if (fieldErrors.cost) setFieldErrors((prev) => ({ ...prev, cost: undefined }));
          }}
          aria-invalid={Boolean(fieldErrors.cost) || undefined}
          className="font-mono tabular-nums"
          required
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {COST_PRESETS.map((preset) => {
            const active = cost === String(preset);
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setCost(String(preset));
                  if (fieldErrors.cost) setFieldErrors((prev) => ({ ...prev, cost: undefined }));
                }}
                className={`inline-flex min-h-8 cursor-pointer items-center rounded-full border px-2.5 font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                  active
                    ? 'border-[#FF5400] bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]'
                    : 'border-border bg-secondary/50 text-muted-foreground hover-fine:hover:text-foreground'
                }`}
              >
                {preset.toLocaleString()} pts
              </button>
            );
          })}
        </div>
        {fieldErrors.cost ? (
          <p className="text-xs font-medium text-destructive">{fieldErrors.cost}</p>
        ) : null}
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="perk-quantity">Stock limit</Label>
          <label
            htmlFor="perk-unlimited"
            className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-xs font-medium text-foreground select-none"
          >
            <input
              id="perk-unlimited"
              type="checkbox"
              checked={isUnlimited}
              onChange={(e) => {
                const next = e.target.checked;
                setIsUnlimited(next);
                if (next) {
                  setFieldErrors((prev) => ({ ...prev, quantity: undefined }));
                } else {
                  requestAnimationFrame(() => quantityInputRef.current?.focus());
                }
              }}
              className="size-4 accent-[#FF5400]"
            />
            <span>Unlimited stock</span>
          </label>
        </div>
        <Input
          ref={quantityInputRef}
          id="perk-quantity"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          disabled={isUnlimited}
          placeholder={isUnlimited ? 'Open stock (unlimited)' : 'e.g. 25'}
          value={isUnlimited ? '' : quantity}
          onChange={(e) => {
            setQuantity(e.target.value);
            if (fieldErrors.quantity) {
              setFieldErrors((prev) => ({ ...prev, quantity: undefined }));
            }
          }}
          aria-invalid={Boolean(fieldErrors.quantity) || undefined}
          className="font-mono tabular-nums disabled:opacity-50"
        />
        {fieldErrors.quantity ? (
          <p className="text-xs font-medium text-destructive">{fieldErrors.quantity}</p>
        ) : null}
      </div>

      <label
        htmlFor="perk-active"
        className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-secondary/25 px-3.5 py-2.5 select-none"
      >
        <div>
          <span className="block text-xs font-semibold text-foreground">
            Active in student catalogue
          </span>
          <span className="block text-[11px] text-muted-foreground">
            Turn off to pause this perk without deleting it.
          </span>
        </div>
        <input
          id="perk-active"
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="size-4 shrink-0 accent-[#FF5400]"
        />
      </label>

      <DialogFooter className="mt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={mutation.isPending}
          className="bg-[#FF5400] text-white hover-fine:hover:bg-[#E04800]"
        >
          {mutation.isPending ? 'Saving…' : 'Save perk'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ManagePerkModal({ isOpen, onClose, perk }: ManagePerkModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md bg-card text-card-foreground border-border">
        <DialogHeader>
          <DialogTitle className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
            {perk ? 'Edit Perk' : 'Add Perk'}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Set the point cost and optional stock limit.
          </DialogDescription>
        </DialogHeader>
        {isOpen ? (
          <ManagePerkForm
            key={perk?.id ?? 'new'}
            perk={perk}
            onClose={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
