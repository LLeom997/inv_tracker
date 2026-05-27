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
import { useInvestments } from '@/hooks/use-portfolio';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { INVESTMENT_TYPES } from '@/lib/investment-types';

interface AddInvestmentFormProps {
  onSuccess?: () => void;
}

export function AddInvestmentForm({ onSuccess }: AddInvestmentFormProps) {
  const [formData, setFormData] = useState({
    type: 'Bank Account',
    name: '',
    description: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const { mutate } = useInvestments();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!formData.name.trim()) {
        toast({
          title: 'Validation Error',
          description: 'Investment name is required',
          variant: 'destructive',
        });
        setIsLoading(false);
        return;
      }

      const response = await fetch('/api/investments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create investment');
      }

      toast({
        title: 'Success',
        description: `${formData.name} has been added to your portfolio!`,
        variant: 'success',
      });

      setFormData({ type: 'Bank Account', name: '', description: '' });
      mutate();
      onSuccess?.();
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
      <h3 className="text-lg font-semibold mb-6">Add New Investment</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">Investment Type *</label>
          <Select value={formData.type} onValueChange={(value) => 
            setFormData({ ...formData, type: value })
          }>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INVESTMENT_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className={`inline-block mt-2 px-2 py-1 rounded text-xs font-medium ${INVESTMENT_TYPES.find(t => t.value === formData.type)?.color || 'bg-gray-100'}`}>
            {INVESTMENT_TYPES.find(t => t.value === formData.type)?.label || formData.type}
          </span>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Investment Name *</label>
          <Input
            type="text"
            placeholder="e.g., Savings Account, VTSAX, Tesla Shares"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            disabled={isLoading}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Description (Optional)</label>
          <Input
            type="text"
            placeholder="Add any notes about this investment"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            disabled={isLoading}
          />
        </div>

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isLoading ? 'Creating...' : 'Add Investment'}
        </Button>
      </form>
    </Card>
  );
}
