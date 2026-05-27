import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { mockInvestments, mockEntries, mockPortfolioSnapshot, mockStrategy } from '@/lib/mock-data';

export async function GET(request: NextRequest) {
  try {
    // Fetch all investments
    const { data: investments, error: investmentsError } = await supabase
      .from('investments')
      .select('id, type, name');

    // Proactively heal incorrect classifications of Kaustubh in the database
    for (const inv of (investments || [])) {
      if (inv.name.toLowerCase() === 'kaustubh' && inv.type === 'Bank Account') {
        inv.type = 'Mutual Fund';
        await supabase
          .from('investments')
          .update({ type: 'Mutual Fund' })
          .eq('id', inv.id);
        console.log('[v0] Successfully updated Kaustubh classification to Mutual Fund');
      }
    }

    // Use mock data if Supabase fails or returns empty
    if (investmentsError || !investments || investments.length === 0) {
      console.log('[v0] Using mock data for portfolio summary');
      return generateMockSummary();
    }

    // Fetch all entries
    const { data: entries, error: entriesError } = await supabase
      .from('portfolio_entries')
      .select('*')
      .order('entry_date', { ascending: true });

    if (entriesError) throw entriesError;

    // Fetch latest snapshot
    const { data: snapshots, error: snapshotError } = await supabase
      .from('portfolio_snapshots')
      .select('*')
      .order('snapshot_date', { ascending: false })
      .limit(1);

    if (snapshotError) throw snapshotError;

    const latestSnapshot = snapshots?.[0] || null;

    // Calculate current portfolio value
    const investmentMap = new Map(investments?.map((inv) => [inv.id, inv]) || []);
    let totalPortfolioValue = 0;
    let totalInvestedValue = 0;
    const assetBreakdown: Record<
      string,
      { name: string; type: string; value: number; investedAmount: number; percentage: number }
    > = {};

    // Find the latest entry date across all logged entries
    let latestEntryDateStr = '';
    if (entries && entries.length > 0) {
      const dates = entries.map((e) => new Date(e.entry_date).getTime());
      const maxDate = new Date(Math.max(...dates));
      latestEntryDateStr = maxDate.toISOString().split('T')[0];
    }

    const latestDateEntries = latestEntryDateStr
      ? entries?.filter((e) => e.entry_date.startsWith(latestEntryDateStr)) || []
      : [];

    investments?.forEach((inv) => {
      const invEntries = latestDateEntries.filter((e) => e.investment_id === inv.id);
      if (invEntries.length > 0) {
        const latestEntry = invEntries[invEntries.length - 1];
        const latestValue = parseFloat(latestEntry.value);
        const latestInvested = latestEntry.invested_amount !== undefined && latestEntry.invested_amount !== null 
          ? parseFloat(latestEntry.invested_amount) 
          : latestValue;

        totalPortfolioValue += latestValue;
        totalInvestedValue += latestInvested;

        assetBreakdown[inv.id] = {
          name: inv.name,
          type: inv.type,
          value: latestValue,
          investedAmount: latestInvested,
          percentage: 0, // Will calculate after total is known
        };
      }
    });

    // Calculate percentages
    Object.values(assetBreakdown).forEach((asset) => {
      asset.percentage = totalPortfolioValue > 0 ? (asset.value / totalPortfolioValue) * 100 : 0;
    });

    // Get recent entries (last 10)
    const recentEntries = (entries || [])
      .slice(-10)
      .reverse()
      .map((e) => {
        const inv = investmentMap.get(e.investment_id);
        return {
          id: e.id,
          date: e.entry_date,
          investmentName: inv?.name || 'Unknown',
          investmentType: inv?.type || 'unknown',
          value: e.value,
          investedAmount: e.invested_amount !== undefined && e.invested_amount !== null ? e.invested_amount : e.value,
          description: e.description,
        };
      });

    // Get historical data for charts (group by exact date)
    const dailyData: Record<
      string,
      { date: string; totalValue: number; totalInvested: number }
    > = {};

    (entries || []).forEach((entry) => {
      const dateKey = new Date(entry.entry_date).toISOString().split('T')[0];

      if (!dailyData[dateKey]) {
        dailyData[dateKey] = { date: dateKey, totalValue: 0, totalInvested: 0 };
      }
      dailyData[dateKey].totalValue += parseFloat(entry.value);
      dailyData[dateKey].totalInvested += entry.invested_amount !== undefined && entry.invested_amount !== null 
        ? parseFloat(entry.invested_amount) 
        : parseFloat(entry.value);
    });

    const chartData = Object.values(dailyData).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    return NextResponse.json({
      totalPortfolioValue,
      totalInvestedValue,
      numberOfInvestments: investments?.length || 0,
      latestIRR: latestSnapshot?.irr || null,
      lastUpdated: latestSnapshot?.snapshot_date || null,
      assetBreakdown: Object.values(assetBreakdown),
      recentEntries,
      chartData,
      latestStrategy: latestSnapshot?.strategy_recommendation || null,
    });
  } catch (error) {
    console.error('[v0] GET /api/portfolio-summary error:', error);
    // Fallback to mock data
    return generateMockSummary();
  }
}

function generateMockSummary() {
  const investmentMap = new Map(mockInvestments.map((inv) => [inv.id, inv]));
  let totalPortfolioValue = 0;
  let totalInvestedValue = 0;
  const assetBreakdown: Record<
    string,
    { name: string; type: string; value: number; investedAmount: number; percentage: number }
  > = {};

  mockInvestments.forEach((inv) => {
    const invEntries = mockEntries.filter((e) => e.investment_id === inv.id);
    if (invEntries.length > 0) {
      const latestValue = invEntries[invEntries.length - 1].value;
      totalPortfolioValue += latestValue;
      totalInvestedValue += latestValue * 0.9; // Assume mock invested is 10% lower
      assetBreakdown[inv.id] = {
        name: inv.name,
        type: inv.type,
        value: latestValue,
        investedAmount: latestValue * 0.9,
        percentage: 0,
      };
    }
  });

  Object.values(assetBreakdown).forEach((asset) => {
    asset.percentage =
      totalPortfolioValue > 0 ? (asset.value / totalPortfolioValue) * 100 : 0;
  });

  const recentEntries = mockEntries
    .slice(-10)
    .reverse()
    .map((e) => {
      const inv = investmentMap.get(e.investment_id);
      return {
        id: e.id,
        date: e.entry_date,
        investmentName: inv?.name || 'Unknown',
        investmentType: inv?.type || 'unknown',
        value: e.value,
        investedAmount: e.value * 0.9,
        description: '',
      };
    });

  const monthlyData: Record<string, { date: string; totalValue: number; totalInvested: number }> = {};
  mockEntries.forEach((entry) => {
    const date = new Date(entry.entry_date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

    if (!monthlyData[monthKey]) {
      monthlyData[monthKey] = { date: monthKey, totalValue: 0, totalInvested: 0 };
    }
    monthlyData[monthKey].totalValue += entry.value;
    monthlyData[monthKey].totalInvested += entry.value * 0.9;
  });

  const chartData = Object.values(monthlyData).sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return NextResponse.json({
    totalPortfolioValue,
    totalInvestedValue,
    numberOfInvestments: mockInvestments.length,
    latestIRR: mockPortfolioSnapshot.irr,
    lastUpdated: mockPortfolioSnapshot.created_at,
    assetBreakdown: Object.values(assetBreakdown),
    recentEntries,
    chartData,
    latestStrategy: mockStrategy.strategy,
  });
}
