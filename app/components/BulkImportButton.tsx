'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useInvestments, usePortfolio } from '@/hooks/use-portfolio';
import { FileText, Loader2, Check, RefreshCw, AlertCircle, Sparkles } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface ExtractedRow {
  investmentName: string;
  investedAmount: number;
  value: number;
  entryDate?: string;
}

export function BulkImportButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<'input' | 'preview'>('input');
  const [rawText, setRawText] = useState('');
  const [importDate, setImportDate] = useState('2026-05-21'); // Default to user's desired date
  const [isProcessing, setIsProcessing] = useState(false);
  const [totalToImport, setTotalToImport] = useState(0);
  const [importedCount, setImportedCount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [rows, setRows] = useState<ExtractedRow[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [saveProgress, setSaveProgress] = useState('');

  const { toast } = useToast();
  const { investments, mutate: mutateInvestments } = useInvestments();
  const { mutate: mutatePortfolio } = usePortfolio();

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open && !isSaving) {
      resetState();
    }
  };

  const resetState = () => {
    setStep('input');
    setRawText('');
    setImportDate('2026-05-21');
    setIsProcessing(false);
    setIsSaving(false);
    setRows([]);
    setSelectedIndices([]);
    setSaveProgress('');
    setTotalToImport(0);
    setImportedCount(0);
  };

  const handleAnalyzeSheet = async () => {
    if (!rawText.trim()) {
      toast({
        title: 'Input Empty',
        description: 'Please copy-paste some spreadsheet lines first.',
        variant: 'destructive',
      });
      return;
    }

    setIsProcessing(true);
    try {
      const response = await fetch('/api/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText,
          date: importDate,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to analyze sheet data.');
      }

      const result = await response.json();
      if (result.entries && result.entries.length > 0) {
        setRows(result.entries);
        setSelectedIndices(result.entries.map((_: any, idx: number) => idx)); // select all by default
        if (result.date) {
          setImportDate(result.date);
        }
        setStep('preview');
      } else {
        throw new Error('No valid investment rows parsed.');
      }
    } catch (e) {
      toast({
        title: 'Parsing Failed',
        description: e instanceof Error ? e.message : 'Could not parse spreadsheet text.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleRow = (index: number) => {
    if (selectedIndices.includes(index)) {
      setSelectedIndices((prev) => prev.filter((i) => i !== index));
    } else {
      setSelectedIndices((prev) => [...prev, index]);
    }
  };

  const handleImportSelected = async () => {
    if (selectedIndices.length === 0) {
      toast({
        title: 'No Rows Selected',
        description: 'Please check at least one row to import.',
        variant: 'destructive',
      });
      return;
    }

    const activeEntries = rows.filter((_, idx) => selectedIndices.includes(idx));
    setIsSaving(true);
    setTotalToImport(activeEntries.length);
    setImportedCount(0);
    setIsOpen(false); // Close dialog immediately to unblock user

    try {
      for (let i = 0; i < activeEntries.length; i++) {
        const entry = activeEntries[i];
        setSaveProgress(`Importing ${entry.investmentName} (${i + 1}/${activeEntries.length})...`);

        // Step A: Find or create the investment
        let investmentId = '';
        const match = investments?.find(
          (inv: any) => inv.name.toLowerCase() === entry.investmentName.toLowerCase()
        );

        if (match) {
          investmentId = match.id;
        } else {
          // Create new investment
          const invResponse = await fetch('/api/investments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: entry.investmentName,
              type: mapToSupportedTypes(entry.investmentName),
              description: 'Created via spreadsheet bulk import',
            }),
          });

          if (!invResponse.ok) {
            const errData = await invResponse.json().catch(() => ({}));
            throw new Error(`Failed to create asset ${entry.investmentName}: ${errData.error || 'Server error'}`);
          }
          const newInv = await invResponse.json();
          investmentId = newInv.id;
        }

        // Step B: Log value entries
        const targetDate = entry.entryDate || importDate;
        const fullDateTime = `${targetDate}T12:00:00Z`; // Noon UTC
        const entryResponse = await fetch('/api/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            investment_id: investmentId,
            entry_date: fullDateTime,
            value: entry.value,
            invested_amount: entry.investedAmount,
            description: `Imported from spreadsheet bulk values`,
          }),
        });

        if (!entryResponse.ok) {
          const errData = await entryResponse.json().catch(() => ({}));
          throw new Error(`Failed to log entry values for ${entry.investmentName}: ${errData.error || 'Server error'}`);
        }

        setImportedCount(i + 1);
      }

      toast({
        title: 'Import Successful!',
        description: `Successfully logged ${activeEntries.length} investment entries in the background.`,
        variant: 'success',
      });

      mutateInvestments();
      mutatePortfolio();

      setTimeout(() => {
        mutatePortfolio();
      }, 2000);
    } catch (e) {
      toast({
        title: 'Import Interrupted',
        description: e instanceof Error ? e.message : 'An error occurred during bulk saving.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
      setSaveProgress('');
      setRows([]);
      setSelectedIndices([]);
      setTotalToImport(0);
      setImportedCount(0);
    }
  };

  const mapToSupportedTypes = (name: string): string => {
    const lower = name.toLowerCase();
    if (lower.includes('eq') || lower.includes('stock') || lower.includes('shares') || lower.includes('khan')) return 'Equity';
    if (lower.includes('funds') || lower.includes('mf') || lower.includes('fund') || lower.includes('case') || lower.includes('kaustubh')) return 'Mutual Fund';
    if (lower.includes('deposit') || lower.includes('account') || lower.includes('bank') || lower.includes('sbi') || lower.includes('hdfc')) return 'Bank Account';
    if (lower.includes('coin') || lower.includes('crypto')) return 'Crypto';
    if (lower.includes('house') || lower.includes('estate') || lower.includes('property')) return 'Real Estate';
    return 'Custom';
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        variant="outline"
        className="border-green-600/40 hover:border-green-600 bg-green-500/5 hover:bg-green-500/10 text-green-700 dark:text-green-400 font-semibold gap-2"
      >
        <FileText className="h-4 w-4" />
        Sheet Import (₹)
      </Button>

      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[520px] max-h-[85vh] p-0 flex flex-col overflow-hidden">
          {/* Static Header Section */}
          <div className="p-6 pb-4 border-b flex-shrink-0 bg-background">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-2xl font-bold text-green-700 dark:text-green-400">
                <Sparkles className="h-6 w-6 text-green-600" />
                Spreadsheet AI Bulk Import
              </DialogTitle>
              <DialogDescription>
                Copy-paste tabular values directly from Google Sheets/Excel. We parse amounts, clean formatting, and map names automatically.
              </DialogDescription>
            </DialogHeader>
          </div>

          {/* Scrollable Center Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* Step 1: Input text box */}
            {step === 'input' && (
              <div className="space-y-4 py-1">
                <div className="space-y-1.5">
                  <Label htmlFor="import-date" className="font-semibold text-sm">
                    Log Entry Transaction Date *
                  </Label>
                  <Input
                    id="import-date"
                    type="date"
                    value={importDate}
                    onChange={(e) => setImportDate(e.target.value)}
                    className="h-9 border-primary/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="sheet-text" className="font-semibold text-sm">
                      Copy-Paste Excel/Sheets Rows
                    </Label>
                    <span className="text-xs text-muted-foreground italic">Include column headers or not</span>
                  </div>
                  <Textarea
                    id="sheet-text"
                    placeholder={`You can paste sheet rows or JSON data!

Option A (Excel/Sheets):
Zerodha EQ\t₹44,602\t₹41,382
Kaustubh\t₹3,61,129\t₹5,09,957

Option B (JSON format):
{
  "date": "13-Jan-2026",
  "portfolio": [
    { "Entity": "Zerodha EQ", "Invested": 44602, "Current": 41382 }
  ],
  "bank_balances": [
    { "Bank": "HDFC", "Balance": 6997 }
  ]
}`}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    className="min-h-[220px] font-mono text-xs whitespace-pre leading-relaxed"
                    disabled={isProcessing}
                  />
                </div>
              </div>
            )}

            {/* Step 2: Checklist Preview */}
            {step === 'preview' && (
              <div className="space-y-4 py-1">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-xs font-bold text-green-700 uppercase tracking-wider">
                    Parsed {rows.length} rows for {new Date(importDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                  </span>
                  <span className="text-xs text-muted-foreground font-semibold">
                    {selectedIndices.length} Selected
                  </span>
                </div>

                {/* Parsed list details */}
                <div className="border rounded-lg divide-y text-xs max-h-[300px] overflow-y-auto bg-muted/10">
                  {rows.map((row, index) => {
                    const isChecked = selectedIndices.includes(index);
                    const exists = investments?.some(
                      (inv: any) => inv.name.toLowerCase() === row.investmentName.toLowerCase()
                    );

                    return (
                      <div
                        key={index}
                        className={`p-3 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors ${
                          isChecked ? '' : 'opacity-55 bg-muted/20'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleRow(index)}
                            className="rounded text-green-600 focus:ring-green-500 h-4 w-4 cursor-pointer"
                            disabled={isSaving}
                          />
                          <div>
                            <p className="font-bold text-foreground flex items-center gap-1.5">
                              {row.investmentName}
                              <span className={`px-1.5 py-0.2 text-[9px] rounded-full font-bold uppercase ${
                                exists 
                                  ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                                  : 'bg-green-50 text-green-700 border border-green-100'
                              }`}>
                                {exists ? 'Existing' : 'New Asset'}
                              </span>
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center flex-wrap gap-1.5">
                              <span>Type: {mapToSupportedTypes(row.investmentName)}</span>
                              {row.entryDate && row.entryDate !== importDate && (
                                <span className="font-bold text-[9px] text-amber-700 bg-amber-50 dark:bg-amber-950/30 px-1 rounded border border-amber-100">
                                  Date: {new Date(row.entryDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-muted-foreground">Invested: {formatCurrency(row.investedAmount)}</p>
                          <p className="font-bold text-green-600 mt-0.5">Value: {formatCurrency(row.value)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Progress text */}
                {saveProgress && (
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-2.5 flex items-center gap-2 text-xs text-primary font-semibold animate-pulse justify-center">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    {saveProgress}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Static Footer Section */}
          <div className="p-6 pt-4 border-t bg-muted/20 flex-shrink-0 bg-background">
            {step === 'input' && (
              <Button
                onClick={handleAnalyzeSheet}
                disabled={isProcessing || !rawText.trim()}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold h-11"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing Sheet...
                  </>
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    Analyze & Preview
                  </>
                )}
              </Button>
            )}

            {step === 'preview' && (
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setStep('input')}
                  disabled={isSaving}
                  className="flex-1 h-11"
                >
                  Back
                </Button>
                <Button
                  onClick={handleImportSelected}
                  disabled={isSaving}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold h-11"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      Import Selected ({selectedIndices.length})
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Floating Bottom-Right Progress Overlay */}
      {isSaving && (
        <div className="fixed bottom-6 right-6 z-50 bg-background/95 border shadow-2xl rounded-2xl p-4 w-80 border-green-500/30 animate-slideUp backdrop-blur-md flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-green-700 dark:text-green-400 flex items-center gap-1.5 animate-pulse">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-green-600" />
              Importing Portfolio Data...
            </span>
            <span className="text-[10px] font-bold text-muted-foreground">
              {importedCount} / {totalToImport}
            </span>
          </div>

          <p className="text-[10px] text-muted-foreground truncate font-semibold">
            {saveProgress}
          </p>

          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden border">
            <div
              className="bg-green-600 h-full rounded-full transition-all duration-300"
              style={{ width: `${totalToImport > 0 ? (importedCount / totalToImport) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}
    </>
  );
}
