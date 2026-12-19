import { useState, type FormEvent } from 'react';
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
  const [quantity, setQuantity] = useState(
    perk && perk.quantityRemaining !== null
      ? perk.quantityRemaining.toString()
      : '',
  );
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
    mutation.mutate({
      name: name.trim(),
      description: description.trim(),
      cost: parseInt(cost, 10),
      quantityRemaining: quantity !== '' ? parseInt(quantity, 10) : null,
      isActive: true,
    });
  };

  const apiError =
    (mutation.error as { response?: { data?: { error?: string } } } | null)?.response?.data?.error ||
    'Could not save perk. Check the fields and try again.';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mutation.isError ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{apiError}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="perk-name">Perk title</Label>
        <Input
          id="perk-name"
          placeholder="e.g. On-Duty (OD) Academic Pass, CTF Priority Slot"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="perk-description">Fulfillment details</Label>
        <Textarea
          id="perk-description"
          placeholder="Explain what students receive and any approval rules…"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <Label htmlFor="perk-cost">Cost (points)</Label>
          <Input
            id="perk-cost"
            type="number"
            min="0"
            placeholder="500"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            className="font-mono tabular-nums"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="perk-quantity">Stock limit (optional)</Label>
          <Input
            id="perk-quantity"
            type="number"
            min="0"
            placeholder="Blank = open stock"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="font-mono tabular-nums"
          />
        </div>
      </div>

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
