'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useInvestments, usePortfolio } from '@/hooks/use-portfolio';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

interface AddEntryFormProps {
  onSuccess?: () => void;
}

export function AddEntryForm({ onSuccess }: AddEntryFormProps) {
  const [formData, setFormData] = useState({
    investment_id: '',
    entry_date: new Date().toISOString().split('T')[0],
    entry_time: new Date().toTimeString().split(' ')[0],
    value: '',
    description: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const { investments } = useInvestments();
  const { mutate: mutatePortfolio } = usePortfolio();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!formData.investment_id) {
        toast({
          title: 'Validation Error',
          description: 'Please select an investment',
          variant: 'destructive',
        });
        setIsLoading(false);
        return;
      }

      if (!formData.value || parseFloat(formData.value) < 0) {
        toast({
          title: 'Validation Error',
          description: 'Please enter a valid value',
          variant: 'destructive',
        });
        setIsLoading(false);
        return;
      }

      // Combine date and time
      const fullDateTime = `${formData.entry_date}T${formData.entry_time}:00Z`;

      const response = await fetch('/api/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investment_id: formData.investment_id,
          entry_date: fullDateTime,
          value: parseFloat(formData.value),
          description: formData.description || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create entry');
      }

      toast({
        title: 'Success',
        description: `Entry logged and portfolio updated! Calculating IRR...`,
        variant: 'success',
      });

      // Reset form
      setFormData({
        investment_id: '',
        entry_date: new Date().toISOString().split('T')[0],
        entry_time: new Date().toTimeString().split(' ')[0],
        value: '',
        description: '',
      });

      // Refresh portfolio data
      mutatePortfolio();
      onSuccess?.();

      // Wait a moment for strategy calculation
      setTimeout(() => mutatePortfolio(), 2000);
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'An error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="p-6">
      <h3 className="text-lg font-semibold mb-6">Log Portfolio Entry</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">Investment *</label>
          <Select value={formData.investment_id} onValueChange={(value) =>
            setFormData({ ...formData, investment_id: value })
          }>
            <SelectTrigger>
              <SelectValue placeholder="Select an investment" />
            </SelectTrigger>
            <SelectContent>
              {investments?.map((inv: any) => (
                <SelectItem key={inv.id} value={inv.id}>
                  {inv.name} ({inv.type})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Date *</label>
            <Input
              type="date"
              value={formData.entry_date}
              onChange={(e) => setFormData({ ...formData, entry_date: e.target.value })}
              disabled={isLoading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Time (Optional)</label>
            <Input
              type="time"
              value={formData.entry_time}
              onChange={(e) => setFormData({ ...formData, entry_time: e.target.value })}
              disabled={isLoading}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Value (₹) *</label>
          <Input
            type="number"
            step="0.01"
            placeholder="0.00"
            value={formData.value}
            onChange={(e) => setFormData({ ...formData, value: e.target.value })}
            disabled={isLoading}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Notes (Optional)</label>
          <Input
            type="text"
            placeholder="Add notes about this entry"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            disabled={isLoading}
          />
        </div>

        <Button type="submit" className="w-full" disabled={isLoading || !investments?.length}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isLoading ? 'Adding Entry...' : 'Log Entry'}
        </Button>

        {!investments?.length && (
          <p className="text-sm text-muted-foreground">
            Add an investment first to log entries.
          </p>
        )}
      </form>
    </Card>
  );
}
