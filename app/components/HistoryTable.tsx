'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { useEntries, useInvestments } from '@/hooks/use-portfolio';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { getInvestmentTypeColor } from '@/lib/investment-types';
import { Trash2, Edit2, Check, X, AlertCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export function HistoryTable() {
  const [investmentFilter, setInvestmentFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'value'>('date');
  const { entries, isLoading, mutate } = useEntries();
  const { investments } = useInvestments();
  const { toast } = useToast();

  // Multi-select Checkbox State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  // Inline Cell Editing State
  const [editingCell, setEditingCell] = useState<{
    id: string;
    field: 'invested_amount' | 'value' | 'description';
    val: string;
  } | null>(null);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-12 bg-muted rounded animate-pulse" />
          ))}
        </div>
      </Card>
    );
  }

  const entriesList = Array.isArray(entries) ? entries : [];

  if (entriesList.length === 0) {
    return (
      <Card className="p-6">
        <p className="text-center text-muted-foreground py-12">
          No entries found. Start logging your portfolio entries.
        </p>
      </Card>
    );
  }

  // Filter & Sort
  const filteredEntries = entriesList.filter((entry: any) => {
    if (investmentFilter === 'all') return true;
    return entry.investment_id === investmentFilter;
  });

  const sortedEntries = [...filteredEntries].sort((a: any, b: any) => {
    if (sortBy === 'date') {
      return new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime();
    } else {
      return b.value - a.value;
    }
  });

  // Checkbox management
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(sortedEntries.map((e) => e.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (checked: boolean, id: string) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, id]);
    } else {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    }
  };

  // Single Delete
  const handleDelete = async (entryId: string) => {
    if (!confirm('Are you sure you want to delete this entry?')) return;

    try {
      const response = await fetch(`/api/entries/${entryId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        toast({
          title: 'Success',
          description: 'Entry deleted successfully',
          variant: 'success',
        });
        setSelectedIds((prev) => prev.filter((item) => item !== entryId));
        mutate();
      } else {
        throw new Error('Failed to delete');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete entry',
        variant: 'destructive',
      });
      console.error(error);
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedIds.length} selected entries?`)) return;
    setIsBulkUpdating(true);
    try {
      const response = await fetch('/api/entries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: selectedIds,
          action: 'delete',
        }),
      });

      if (response.ok) {
        toast({
          title: 'Success',
          description: `${selectedIds.length} entries deleted in bulk.`,
          variant: 'success',
        });
        setSelectedIds([]);
        mutate();
      } else {
        throw new Error('Bulk delete failed');
      }
    } catch (e) {
      toast({
        title: 'Bulk Delete Error',
        description: 'Failed to delete entries in bulk.',
        variant: 'destructive',
      });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Delete All Entries
  const handleDeleteAll = async () => {
    if (!confirm('⚠️ WARNING: Are you sure you want to delete ALL entries in your portfolio history? This action is permanent and cannot be undone.')) return;
    setIsBulkUpdating(true);
    try {
      const response = await fetch('/api/entries', {
        method: 'DELETE',
      });

      if (response.ok) {
        toast({
          title: 'All Entries Cleared',
          description: 'Successfully deleted all portfolio entries.',
          variant: 'success',
        });
        setSelectedIds([]);
        mutate();
      } else {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to clear database.');
      }
    } catch (e) {
      toast({
        title: 'Error Clearing History',
        description: e instanceof Error ? e.message : 'Could not delete all entries.',
        variant: 'destructive',
      });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Clean Duplicate Entries
  const handleCleanDuplicates = async () => {
    setIsBulkUpdating(true);
    try {
      const response = await fetch('/api/entries/clean-duplicates', {
        method: 'POST',
      });

      if (response.ok) {
        const result = await response.json();
        toast({
          title: 'Duplicates Cleaned',
          description: result.message || 'Successfully cleaned up duplicate entries.',
          variant: 'success',
        });
        mutate();
      } else {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to clean duplicates.');
      }
    } catch (e) {
      toast({
        title: 'Clean Error',
        description: e instanceof Error ? e.message : 'Could not clean duplicate entries.',
        variant: 'destructive',
      });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Bulk Value Update
  const handleBulkUpdateValues = async (field: 'invested_amount' | 'value') => {
    const inputPrompt = field === 'invested_amount' ? 'invested capital' : 'current valuation';
    const amountStr = prompt(`Enter the new ₹ amount to bulk set for ${selectedIds.length} selected entries:`);
    if (amountStr === null) return;
    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount < 0) {
      alert('Please enter a valid positive number.');
      return;
    }

    setIsBulkUpdating(true);
    try {
      const payload: any = { ids: selectedIds };
      if (field === 'invested_amount') payload.invested_amount = amount;
      else payload.value = amount;

      const response = await fetch('/api/entries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        toast({
          title: 'Success',
          description: `Bulk updated ${inputPrompt} to ${formatCurrency(amount)} for ${selectedIds.length} records.`,
          variant: 'success',
        });
        setSelectedIds([]);
        mutate();
      } else {
        throw new Error('Bulk update failed');
      }
    } catch (e) {
      toast({
        title: 'Bulk Update Error',
        description: 'Failed to update entries.',
        variant: 'destructive',
      });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Inline Cell Save
  const handleInlineSave = async () => {
    if (!editingCell) return;
    const { id, field, val } = editingCell;

    // Validate float inputs
    if (field === 'value' || field === 'invested_amount') {
      const num = parseFloat(val);
      if (isNaN(num) || num < 0) {
        toast({
          title: 'Validation Error',
          description: 'Please input a valid numeric amount.',
          variant: 'destructive',
        });
        return;
      }
    }

    try {
      const response = await fetch(`/api/entries/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          [field]: field === 'description' ? val : parseFloat(val),
        }),
      });

      if (response.ok) {
        setEditingCell(null);
        mutate();
        toast({
          title: 'Cell Updated',
          description: 'Entry cell updated successfully.',
          variant: 'success',
        });
      } else {
        throw new Error('Save cell failed');
      }
    } catch (e) {
      toast({
        title: 'Error',
        description: 'Could not save inline update.',
        variant: 'destructive',
      });
    }
  };

  // Handle cell pasting
  const handlePasteInCell = (e: React.ClipboardEvent<HTMLInputElement>, field: 'invested_amount' | 'value' | 'description') => {
    const pastedText = e.clipboardData.getData('Text');
    if (!pastedText) return;

    if (field === 'invested_amount' || field === 'value') {
      // Strip out ₹, commas, or currencies
      const cleanNum = pastedText.replace(/[^\d.]/g, '');
      if (cleanNum) {
        e.preventDefault();
        setEditingCell((prev: any) => prev ? { ...prev, val: cleanNum } : null);
      }
    }
  };

  return (
    <Card className="p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6 gap-4">
        <div className="flex items-center gap-3">
          <h3 className="text-xl font-bold">Entry History</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCleanDuplicates}
            disabled={isBulkUpdating}
            className="text-amber-600 border-amber-500/20 hover:bg-amber-500/10 h-7 text-xs font-semibold"
          >
            Clean Duplicates
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDeleteAll}
            disabled={isBulkUpdating}
            className="text-destructive border-destructive/20 hover:bg-destructive/10 h-7 text-xs font-semibold"
          >
            Clear History (Delete All)
          </Button>
        </div>
        
        {/* Bulk operations toolbar */}
        {selectedIds.length > 0 && (
          <div className="bg-primary/5 border border-primary/20 rounded-lg p-2 flex flex-wrap items-center gap-2 animate-fadeIn">
            <span className="text-xs font-bold text-primary px-2">
              {selectedIds.length} Selected
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={isBulkUpdating}
              onClick={() => handleBulkUpdateValues('invested_amount')}
              className="h-8 text-xs border-primary/20 hover:bg-primary/10"
            >
              Bulk Set Invested (₹)
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isBulkUpdating}
              onClick={() => handleBulkUpdateValues('value')}
              className="h-8 text-xs border-primary/20 hover:bg-primary/10"
            >
              Bulk Set Current (₹)
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isBulkUpdating}
              onClick={handleBulkDelete}
              className="h-8 text-xs font-bold"
            >
              Bulk Delete
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
              className="h-8 text-xs text-muted-foreground"
            >
              Clear
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium mb-2">Filter by Investment</label>
          <Select value={investmentFilter} onValueChange={setInvestmentFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Investments</SelectItem>
              {Array.isArray(investments) && investments.map((inv: any) => (
                <SelectItem key={inv.id} value={inv.id}>
                  {inv.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Sort By</label>
          <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Date (Newest First)</SelectItem>
              <SelectItem value="value">Current Valuation (Highest First)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Results</label>
          <Input
            type="text"
            value={`${sortedEntries.length} entries`}
            disabled
            className="bg-muted"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 border-b">
            <tr>
              <th className="py-3 px-4 w-10 text-center">
                <input
                  type="checkbox"
                  checked={selectedIds.length === sortedEntries.length && sortedEntries.length > 0}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="rounded text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                />
              </th>
              <th className="text-left py-3 px-4 font-semibold">Date</th>
              <th className="text-left py-3 px-4 font-semibold">Investment</th>
              <th className="text-left py-3 px-4 font-semibold">Type</th>
              <th className="text-right py-3 px-4 font-semibold">Invested (₹)</th>
              <th className="text-right py-3 px-4 font-semibold">Current Value (₹)</th>
              <th className="text-left py-3 px-4 font-semibold">Notes (Click to Edit)</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {sortedEntries.map((entry: any) => {
              const investment = Array.isArray(investments) ? investments.find((inv: any) => inv.id === entry.investment_id) : null;
              
              const isEditingInvested = editingCell?.id === entry.id && editingCell?.field === 'invested_amount';
              const isEditingValue = editingCell?.id === entry.id && editingCell?.field === 'value';
              const isEditingDesc = editingCell?.id === entry.id && editingCell?.field === 'description';

              const displayInvested = entry.invested_amount !== undefined && entry.invested_amount !== null
                ? parseFloat(entry.invested_amount)
                : parseFloat(entry.value);

              return (
                <tr key={entry.id} className="hover:bg-muted/40 transition-colors">
                  {/* Select row Checkbox */}
                  <td className="py-3 px-4 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(entry.id)}
                      onChange={(e) => handleSelectRow(e.target.checked, entry.id)}
                      className="rounded text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                    />
                  </td>

                  {/* Transaction Date */}
                  <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                    {formatDate(entry.entry_date)}
                  </td>

                  {/* Asset Name */}
                  <td className="py-3 px-4 font-medium">{investment?.name || 'Unknown'}</td>

                  {/* Asset Type */}
                  <td className="py-3 px-4">
                    {investment?.type ? (
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${getInvestmentTypeColor(investment.type)}`}>
                        {investment.type}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>

                  {/* Invested Amount Cell with Double-Click Quick Inline Edit & Copy-Paste support */}
                  <td
                    className="py-3 px-4 text-right cursor-pointer group font-semibold border-r"
                    onDoubleClick={() => setEditingCell({ id: entry.id, field: 'invested_amount', val: String(displayInvested) })}
                  >
                    {isEditingInvested ? (
                      <div className="flex items-center gap-1.5 justify-end">
                        <Input
                          type="text"
                          value={editingCell.val}
                          onChange={(e) => setEditingCell({ ...editingCell, val: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && handleInlineSave()}
                          onPaste={(e) => handlePasteInCell(e, 'invested_amount')}
                          className="h-7 w-28 text-right px-1 font-semibold"
                          autoFocus
                        />
                        <Button size="icon" onClick={handleInlineSave} className="h-6 w-6 bg-green-600 hover:bg-green-700">
                          <Check className="h-3.5 w-3.5 text-white" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => setEditingCell(null)} className="h-6 w-6">
                          <X className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1.5">
                        <span>{formatCurrency(displayInvested)}</span>
                        <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-40 transition-opacity text-primary" />
                      </div>
                    )}
                  </td>

                  {/* Current Valuation Cell with Double-Click Quick Inline Edit & Copy-Paste support */}
                  <td
                    className="py-3 px-4 text-right cursor-pointer group font-bold text-green-600 border-r"
                    onDoubleClick={() => setEditingCell({ id: entry.id, field: 'value', val: String(entry.value) })}
                  >
                    {isEditingValue ? (
                      <div className="flex items-center gap-1.5 justify-end">
                        <Input
                          type="text"
                          value={editingCell.val}
                          onChange={(e) => setEditingCell({ ...editingCell, val: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && handleInlineSave()}
                          onPaste={(e) => handlePasteInCell(e, 'value')}
                          className="h-7 w-28 text-right px-1 font-bold text-green-600"
                          autoFocus
                        />
                        <Button size="icon" onClick={handleInlineSave} className="h-6 w-6 bg-green-600 hover:bg-green-700">
                          <Check className="h-3.5 w-3.5 text-white" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => setEditingCell(null)} className="h-6 w-6">
                          <X className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1.5">
                        <span>{formatCurrency(entry.value)}</span>
                        <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-40 transition-opacity text-primary" />
                      </div>
                    )}
                  </td>

                  {/* Notes / Description cell with Quick Inline Edit */}
                  <td
                    className="py-3 px-4 text-muted-foreground text-xs cursor-pointer group max-w-[200px] truncate"
                    onDoubleClick={() => setEditingCell({ id: entry.id, field: 'description', val: entry.description || '' })}
                  >
                    {isEditingDesc ? (
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="text"
                          value={editingCell.val}
                          onChange={(e) => setEditingCell({ ...editingCell, val: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && handleInlineSave()}
                          className="h-7 text-xs flex-1"
                          autoFocus
                        />
                        <Button size="icon" onClick={handleInlineSave} className="h-6 w-6 bg-green-600 hover:bg-green-700">
                          <Check className="h-3.5 w-3.5 text-white" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => setEditingCell(null)} className="h-6 w-6">
                          <X className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 justify-between">
                        <span>{entry.description || '—'}</span>
                        <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-40 transition-opacity text-primary flex-shrink-0" />
                      </div>
                    )}
                  </td>

                  {/* Action Delete Single */}
                  <td className="py-3 px-4 text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(entry.id)}
                      className="h-8 w-8 p-0"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      
      <div className="flex justify-between items-center mt-4">
        <span className="text-xs text-muted-foreground">
          Double-click any Invested, Valuation or Note cell to quickly edit or paste values inline.
        </span>
      </div>
    </Card>
  );
}
