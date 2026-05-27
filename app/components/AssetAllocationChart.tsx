'use client';

import { Card } from '@/components/ui/card';
import { usePortfolio } from '@/hooks/use-portfolio';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { formatCurrency } from '@/lib/utils';

const INVESTMENT_COLORS = [
  '#2563eb', // Premium Royal Blue
  '#0d9488', // Teal
  '#7c3aed', // Purple
  '#ea580c', // Dark Orange
  '#db2777', // Deep Pink
];

const BANK_COLORS = [
  '#059669', // Emerald Green
  '#0284c7', // Cyan Blue
  '#d97706', // Amber Yellow
  '#e11d48', // Crimson Red
  '#4f46e5', // Indigo
];

export function AssetAllocationChart() {
  const { portfolio, isLoading } = usePortfolio();

  if (isLoading) {
    return (
      <Card className="p-6 col-span-full">
        <div className="h-80 bg-muted rounded animate-pulse" />
      </Card>
    );
  }

  if (!portfolio || portfolio.assetBreakdown.length === 0) {
    return (
      <Card className="p-6 col-span-full">
        <p className="text-center text-muted-foreground py-12">
          No assets to display. Add an investment and entry to get started.
        </p>
      </Card>
    );
  }

  // 1. Separate Investments and Banks
  const investments = portfolio.assetBreakdown.filter((asset) => asset.type !== 'Bank Account');
  const banks = portfolio.assetBreakdown.filter((asset) => asset.type === 'Bank Account');

  // Calculate totals
  const totalInvestmentsVal = investments.reduce((sum, item) => sum + item.value, 0);
  const totalBanksVal = banks.reduce((sum, item) => sum + item.value, 0);

  // Map to Pie Chart Data
  const investmentChartData = investments.map((asset) => ({
    name: asset.name,
    value: totalInvestmentsVal > 0 ? parseFloat(((asset.value / totalInvestmentsVal) * 100).toFixed(2)) : 0,
    actualValue: asset.value,
  })).sort((a, b) => b.actualValue - a.actualValue);

  const bankChartData = banks.map((asset) => ({
    name: asset.name,
    value: totalBanksVal > 0 ? parseFloat(((asset.value / totalBanksVal) * 100).toFixed(2)) : 0,
    actualValue: asset.value,
  })).sort((a, b) => b.actualValue - a.actualValue);

  // Performance comparison bar chart data (excluding "Total" entries)
  const barChartData = portfolio.assetBreakdown.map((asset) => ({
    name: asset.name,
    Invested: asset.investedAmount,
    CurrentValue: asset.value,
  })).sort((a, b) => b.CurrentValue - a.CurrentValue);

  const formatYAxisTick = (val: number) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val}`;
  };

  return (
    <div className="space-y-6 col-span-full">
      {/* Side-by-Side Pie Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Investment Portfolio Allocation */}
        <Card className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-bold text-foreground">Investment Portfolio</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Excludes bank account liquid cash</p>
            </div>
            <span className="text-xs font-bold bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full dark:bg-blue-950/30 dark:text-blue-400">
              Total: {formatCurrency(totalInvestmentsVal)}
            </span>
          </div>

          {investmentChartData.length > 0 ? (
            <>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={investmentChartData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={false}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {investmentChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={INVESTMENT_COLORS[index % INVESTMENT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => {
                        const item = investmentChartData.find((d) => d.value === value);
                        return `${formatCurrency(item?.actualValue || 0)} (${Number(value).toFixed(1)}%)`;
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                {investments.map((asset, index) => (
                  <div key={asset.name} className="flex items-center gap-2.5 p-2 rounded bg-muted/20 border border-muted-foreground/5 hover:bg-muted/40 transition-colors">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: INVESTMENT_COLORS[index % INVESTMENT_COLORS.length] }}
                    />
                    <div className="truncate flex-1">
                      <p className="font-bold truncate text-foreground">{asset.name}</p>
                      <p className="text-[10px] text-muted-foreground font-semibold">
                        {formatCurrency(asset.value)} ({((asset.value / totalInvestmentsVal) * 100).toFixed(1)}%)
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-center text-muted-foreground py-12 text-sm">No investment assets to display.</p>
          )}
        </Card>

        {/* Bank & Cash Allocation */}
        <Card className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-bold text-foreground">Cash & Liquid Bank Accounts</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Distribution of balances across banks</p>
            </div>
            <span className="text-xs font-bold bg-green-50 text-green-700 px-2.5 py-1 rounded-full dark:bg-green-950/30 dark:text-green-400">
              Total: {formatCurrency(totalBanksVal)}
            </span>
          </div>

          {bankChartData.length > 0 ? (
            <>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bankChartData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={false}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {bankChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={BANK_COLORS[index % BANK_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => {
                        const item = bankChartData.find((d) => d.value === value);
                        return `${formatCurrency(item?.actualValue || 0)} (${Number(value).toFixed(1)}%)`;
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                {banks.map((asset, index) => (
                  <div key={asset.name} className="flex items-center gap-2.5 p-2 rounded bg-muted/20 border border-muted-foreground/5 hover:bg-muted/40 transition-colors">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: BANK_COLORS[index % BANK_COLORS.length] }}
                    />
                    <div className="truncate flex-1">
                      <p className="font-bold truncate text-foreground">{asset.name}</p>
                      <p className="text-[10px] text-muted-foreground font-semibold">
                        {formatCurrency(asset.value)} ({((asset.value / totalBanksVal) * 100).toFixed(1)}%)
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-center text-muted-foreground py-12 text-sm">No bank accounts logged yet.</p>
          )}
        </Card>
      </div>

      {/* Asset Performance Bar Chart (Invested vs Current Valuation side-by-side) */}
      <Card className="p-6">
        <div className="mb-6">
          <h3 className="text-lg font-bold text-foreground">Capital Performance Analysis</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Comparing Invested Capital against Current Market Valuation across all assets</p>
        </div>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barChartData} margin={{ left: 10, right: 10, top: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={formatYAxisTick} width={75} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value) => formatCurrency(value as number)}
                contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc', borderRadius: '6px' }}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
              <Bar dataKey="Invested" fill="#6366f1" name="Invested Amount" radius={[4, 4, 0, 0]} />
              <Bar dataKey="CurrentValue" fill="#22c55e" name="Current Valuation" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
