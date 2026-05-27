'use client';

import { Card } from '@/components/ui/card';
import { usePortfolio } from '@/hooks/use-portfolio';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatCurrency } from '@/lib/utils';

export function PortfolioTrendChart() {
  const { portfolio, isLoading } = usePortfolio();

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="h-80 bg-muted rounded animate-pulse" />
      </Card>
    );
  }

  if (!portfolio || portfolio.chartData.length === 0) {
    return (
      <Card className="p-6">
        <p className="text-center text-muted-foreground py-12">
          No historical data yet. Add entries over time to see trends.
        </p>
      </Card>
    );
  }

  const chartData = portfolio.chartData.map((point) => ({
    dateStr: new Date(point.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }),
    value: point.totalValue,
    invested: point.totalInvested,
  }));

  const formatYAxisTick = (val: number) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val}`;
  };

  return (
    <Card className="p-6">
      <h3 className="text-lg font-semibold mb-6">Net Wealth & Capital Growth</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData} margin={{ left: 10, right: 10, top: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
          <XAxis dataKey="dateStr" tick={{ fontSize: 11 }} />
          <YAxis tickFormatter={formatYAxisTick} width={75} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(value) => formatCurrency(value as number)}
            labelFormatter={(label) => `Date: ${label}`}
            contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc', borderRadius: '6px' }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
          <Line
            type="monotone"
            dataKey="value"
            stroke="#22c55e"
            strokeWidth={3}
            name="Current Valuation"
            dot={{ fill: '#22c55e', r: 4 }}
            activeDot={{ r: 6 }}
          />
          <Line
            type="monotone"
            dataKey="invested"
            stroke="#6366f1"
            strokeWidth={2}
            strokeDasharray="4 4"
            name="Invested Capital"
            dot={{ fill: '#6366f1', r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}
