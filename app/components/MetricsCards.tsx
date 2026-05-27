'use client';

import { Card } from '@/components/ui/card';
import { usePortfolio } from '@/hooks/use-portfolio';
import { TrendingUp } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export function MetricsCards() {
  const { portfolio, isLoading } = usePortfolio();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-6">
            <div className="h-6 w-20 bg-muted rounded animate-pulse mb-4" />
            <div className="h-8 w-24 bg-muted rounded animate-pulse" />
          </Card>
        ))}
      </div>
    );
  }

  if (!portfolio) {
    return null;
  }

  const lastUpdated = portfolio.lastUpdated
    ? new Date(portfolio.lastUpdated).toLocaleDateString()
    : 'Never';

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Total Portfolio Value</p>
            <p className="text-3xl font-bold mt-2">
              {formatCurrency(portfolio.totalPortfolioValue)}
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Annual IRR</p>
            <p className="text-3xl font-bold mt-2 text-green-600">
              {portfolio.latestIRR !== null ? `${portfolio.latestIRR.toFixed(2)}%` : '—'}
            </p>
          </div>
          <TrendingUp className="text-green-600 opacity-20" size={40} />
        </div>
      </Card>

      <Card className="p-6">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Number of Assets</p>
          <p className="text-3xl font-bold mt-2">{portfolio.numberOfInvestments}</p>
        </div>
      </Card>

      <Card className="p-6">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Last Updated</p>
          <p className="text-xl font-semibold mt-2">{lastUpdated}</p>
        </div>
      </Card>
    </div>
  );
}
