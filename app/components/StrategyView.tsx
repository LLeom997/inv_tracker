'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePortfolio } from '@/hooks/use-portfolio';
import { Loader2, RefreshCw } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

function renderMarkdown(md: string) {
  if (!md) return null;

  const lines = md.split('\n');
  return (
    <div className="space-y-1">
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        // 1. Headings
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={idx} className="text-base font-bold mt-5 mb-2 text-foreground flex items-center border-b pb-1 dark:text-green-500/90">
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={idx} className="text-lg font-bold mt-6 mb-3 text-green-700 dark:text-green-400 border-b pb-1">
              {trimmed.slice(3)}
            </h3>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={idx} className="text-2xl font-bold mt-8 mb-4 text-green-700 dark:text-green-400 border-b-2 pb-1.5">
              {trimmed.slice(2)}
            </h2>
          );
        }

        // 2. Bold text formatter
        const formatBoldText = (text: string) => {
          const parts = text.split('**');
          return parts.map((part, i) => {
            if (i % 2 === 1) {
              return <strong key={i} className="font-extrabold text-foreground">{part}</strong>;
            }
            return part;
          });
        };

        // 3. Bullet points
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <li key={idx} className="list-disc ml-5 mb-1.5 text-sm text-muted-foreground leading-relaxed">
              {formatBoldText(trimmed.slice(2))}
            </li>
          );
        }

        // 4. Horizontal rules
        if (trimmed === '---') {
          return <hr key={idx} className="my-6 border-t border-muted" />;
        }

        // 5. Empty space
        if (trimmed === '') {
          return <div key={idx} className="h-1" />;
        }

        // 6. Default paragraph
        return (
          <p key={idx} className="text-sm text-muted-foreground leading-relaxed mb-1.5">
            {formatBoldText(line)}
          </p>
        );
      })}
    </div>
  );
}

export function StrategyView() {
  const { portfolio, isLoading, mutate } = usePortfolio();
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerateStrategy = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/calculate-strategy', {
        method: 'POST',
      });

      if (response.ok) {
        // Wait a moment then refresh portfolio
        setTimeout(() => mutate(), 1000);
      }
    } catch (error) {
      console.error('Failed to generate strategy:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-muted rounded animate-pulse" />
          ))}
        </div>
      </Card>
    );
  }

  if (!portfolio) {
    return null;
  }

  const lastUpdated = portfolio.lastUpdated
    ? new Date(portfolio.lastUpdated).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Never';

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="p-6">
          <p className="text-sm font-medium text-muted-foreground mb-2">Portfolio Value</p>
          <p className="text-3xl font-bold">{formatCurrency(portfolio.totalPortfolioValue)}</p>
          <p className="text-xs text-muted-foreground mt-2">As of {lastUpdated}</p>
        </Card>

        <Card className="p-6">
          <p className="text-sm font-medium text-muted-foreground mb-2">Annual IRR</p>
          <p className="text-3xl font-bold text-green-600">
            {portfolio.latestIRR !== null ? `${portfolio.latestIRR.toFixed(2)}%` : '—'}
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            {portfolio.latestIRR !== null 
              ? 'Your annualized return'
              : 'Need more data to calculate'}
          </p>
        </Card>

        <Card className="p-6">
          <p className="text-sm font-medium text-muted-foreground mb-2">Assets</p>
          <p className="text-3xl font-bold">{portfolio.numberOfInvestments}</p>
          <p className="text-xs text-muted-foreground mt-2">Investment types</p>
        </Card>
      </div>

      {/* Asset Breakdown */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Current Asset Allocation</h3>
        <div className="space-y-3">
          {portfolio.assetBreakdown.map((asset, index) => (
            <div key={asset.name}>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="font-medium">{asset.name}</p>
                  <p className="text-sm text-muted-foreground">{asset.type}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatCurrency(asset.value)}</p>
                  <p className="text-sm text-muted-foreground">{asset.percentage.toFixed(1)}%</p>
                </div>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-chart-1 h-2 rounded-full"
                  style={{ width: `${asset.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* AI Strategy Recommendation */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold">Investment Strategy</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerateStrategy}
            disabled={isGenerating}
          >
            {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isGenerating ? 'Generating...' : <RefreshCw className="mr-2 h-4 w-4" />}
            Regenerate
          </Button>
        </div>

        {portfolio.latestStrategy ? (
          <Card className="p-6 border bg-muted/10">
            {renderMarkdown(portfolio.latestStrategy)}
          </Card>
        ) : (
          <div className="bg-muted p-6 rounded-lg text-center">
            <p className="text-muted-foreground mb-4">
              No strategy generated yet. Log some entries to get started.
            </p>
            <Button onClick={handleGenerateStrategy} disabled={isGenerating}>
              {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate Strategy
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
