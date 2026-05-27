import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { calculateIRR, rateToPercentage, extractCashFlows } from '@/lib/irr-calculator';
import { generateInvestmentStrategy } from '@/lib/openrouter';

export async function POST(request: NextRequest) {
  try {
    // Fetch all investments
    const { data: investments, error: investmentsError } = await supabase
      .from('investments')
      .select('id, type, name');

    if (investmentsError) throw investmentsError;

    if (!investments || investments.length === 0) {
      return NextResponse.json(
        { error: 'No investments found' },
        { status: 400 }
      );
    }

    // Fetch all entries grouped by date
    const { data: entries, error: entriesError } = await supabase
      .from('portfolio_entries')
      .select('*')
      .order('entry_date', { ascending: true });

    if (entriesError) throw entriesError;

    if (!entries || entries.length === 0) {
      return NextResponse.json(
        { error: 'No entries found' },
        { status: 400 }
      );
    }

    // Group entries by date and calculate total portfolio value per date
    const dateMap = new Map<string, number>();
    entries.forEach((entry) => {
      const dateStr = new Date(entry.entry_date).toISOString().split('T')[0];
      const current = dateMap.get(dateStr) || 0;
      dateMap.set(dateStr, current + entry.value);
    });

    // Convert to array for IRR calculation
    const portfolioByDate = Array.from(dateMap.entries())
      .map(([dateStr, totalValue]) => ({
        entryDate: new Date(dateStr),
        totalValue,
      }))
      .sort((a, b) => a.entryDate.getTime() - b.entryDate.getTime());

    // Calculate IRR
    const cashFlows = extractCashFlows(portfolioByDate);
    const irrDecimal = calculateIRR(cashFlows);
    const irrPercentage = rateToPercentage(irrDecimal);

    // Calculate current portfolio value
    const latestDateStr = Array.from(dateMap.keys()).sort().pop() || '';
    const totalPortfolioValue = dateMap.get(latestDateStr) || 0;

    // Get recent entries for strategy context
    const recentEntries = entries
      .slice(-10)
      .map((e) => {
        const inv = investments.find((i) => i.id === e.investment_id);
        return {
          date: new Date(e.entry_date).toLocaleDateString(),
          investmentName: inv?.name || 'Unknown',
          value: e.value,
        };
      });

    // Calculate asset allocation by type
    const assetAllocation: Record<string, number> = {};
    const assetDetails: Record<
      string,
      { name: string; type: string; value: number }
    > = {};

    investments.forEach((inv) => {
      const invEntries = entries.filter((e) => e.investment_id === inv.id);
      if (invEntries.length > 0) {
        const latestValue = invEntries[invEntries.length - 1].value;
        assetDetails[inv.id] = {
          name: inv.name,
          type: inv.type,
          value: latestValue,
        };
        assetAllocation[inv.type] = (assetAllocation[inv.type] || 0) + latestValue;
      }
    });

    // Generate AI strategy
    const portfolioData = {
      totalValue: totalPortfolioValue,
      irr: irrPercentage,
      assets: Object.values(assetDetails).map((asset) => ({
        ...asset,
        percentage: (asset.value / totalPortfolioValue) * 100,
      })),
      recentEntries,
    };

    const strategy = await generateInvestmentStrategy(portfolioData);

    // Save snapshot
    const { data: snapshot, error: snapshotError } = await supabase
      .from('portfolio_snapshots')
      .insert([
        {
          snapshot_date: new Date().toISOString(),
          total_portfolio_value: totalPortfolioValue,
          irr: irrPercentage,
          strategy_recommendation: strategy,
          portfolio_data_summary: {
            assetAllocation,
            assetDetails: Object.values(assetDetails),
            recentEntries,
          },
        },
      ])
      .select()
      .single();

    if (snapshotError) throw snapshotError;

    return NextResponse.json({
      success: true,
      snapshot,
    });
  } catch (error) {
    console.error('[v0] POST /api/calculate-strategy error:', error);
    return NextResponse.json(
      { error: 'Failed to calculate strategy' },
      { status: 500 }
    );
  }
}
