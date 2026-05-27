'use client';

import { Card } from '@/components/ui/card';
import { usePortfolio } from '@/hooks/use-portfolio';
import { formatCurrency } from '@/lib/utils';

export function RecentActivity() {
  const { portfolio, isLoading } = usePortfolio();

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center justify-between py-3 border-b last:border-b-0">
              <div className="h-4 w-32 bg-muted rounded animate-pulse" />
              <div className="h-4 w-24 bg-muted rounded animate-pulse" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (!portfolio || portfolio.recentEntries.length === 0) {
    return (
      <Card className="p-6">
        <p className="text-center text-muted-foreground py-8">
          No entries yet. Start tracking your investments.
        </p>
      </Card>
    );
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <Card className="p-6">
      <h3 className="text-lg font-semibold mb-6">Recent Activity</h3>
      <div className="space-y-0 divide-y">
        {portfolio.recentEntries.slice(0, 5).map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between py-4 first:pt-0 last:pb-0"
          >
            <div>
              <p className="font-medium">{entry.investmentName}</p>
              <p className="text-sm text-muted-foreground">
                {formatDate(entry.date)} • {entry.investmentType}
              </p>
            </div>
            <p className="font-semibold">{formatCurrency(entry.value)}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
