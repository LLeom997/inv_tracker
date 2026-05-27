import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { mockInvestments, mockEntries } from '@/lib/mock-data';

export async function GET(request: NextRequest) {
  try {
    const { data, error } = await supabase
      .from('investments')
      .select('*')
      .order('created_at', { ascending: false });

    // Use mock data if Supabase query fails or returns empty
    if (error || !data || data.length === 0) {
      console.log('[v0] Using mock data for investments');
      const investmentsWithValues = mockInvestments.map((investment) => {
        const latestEntry = mockEntries
          .filter(e => e.investment_id === investment.id)
          .sort((a, b) => new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime())[0];

        return {
          ...investment,
          currentValue: latestEntry?.value || 0,
          lastUpdated: latestEntry?.entry_date || null,
        };
      });
      return NextResponse.json(investmentsWithValues);
    }

    // Fetch latest values for each investment from Supabase
    const investmentsWithValues = await Promise.all(
      (data || []).map(async (investment) => {
        const { data: latestEntry } = await supabase
          .from('portfolio_entries')
          .select('value, entry_date')
          .eq('investment_id', investment.id)
          .order('entry_date', { ascending: false })
          .limit(1)
          .single();

        return {
          ...investment,
          currentValue: latestEntry?.value || 0,
          lastUpdated: latestEntry?.entry_date || null,
        };
      })
    );

    return NextResponse.json(investmentsWithValues);
  } catch (error) {
    console.error('[v0] GET /api/investments error:', error);
    // Fallback to mock data on error
    const investmentsWithValues = mockInvestments.map((investment) => {
      const latestEntry = mockEntries
        .filter(e => e.investment_id === investment.id)
        .sort((a, b) => new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime())[0];

      return {
        ...investment,
        currentValue: latestEntry?.value || 0,
        lastUpdated: latestEntry?.entry_date || null,
      };
    });
    return NextResponse.json(investmentsWithValues);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type, name, description } = body;

    if (!type || !name) {
      return NextResponse.json(
        { error: 'Missing required fields: type, name' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('investments')
      .insert([
        {
          type,
          name,
          description: description || null,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('[v0] POST /api/investments error:', error);
    return NextResponse.json(
      { error: 'Failed to create investment' },
      { status: 500 }
    );
  }
}
