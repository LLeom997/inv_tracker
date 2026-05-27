import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const investmentId = searchParams.get('investment_id');
    const fromDate = searchParams.get('from_date');
    const toDate = searchParams.get('to_date');

    let query = supabase
      .from('portfolio_entries')
      .select(`
        *,
        investments:investment_id (id, name, type)
      `)
      .order('entry_date', { ascending: false });

    if (investmentId) {
      query = query.eq('investment_id', investmentId);
    }

    if (fromDate) {
      query = query.gte('entry_date', fromDate);
    }

    if (toDate) {
      query = query.lte('entry_date', toDate);
    }

    const { data, error } = await query;

    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('[v0] GET /api/entries error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch entries' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { investment_id, entry_date, value, invested_amount, description } = body;

    if (!investment_id || !entry_date || value === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: investment_id, entry_date, value' },
        { status: 400 }
      );
    }

    // Verify investment exists
    const { data: investment, error: investmentError } = await supabase
      .from('investments')
      .select('id')
      .eq('id', investment_id)
      .single();

    if (investmentError || !investment) {
      return NextResponse.json(
        { error: 'Investment not found' },
        { status: 404 }
      );
    }

    // Automatically remove duplicate entries for the same asset on the same date without asking
    const targetDate = new Date(entry_date).toISOString().split('T')[0];
    const { error: deleteDuplicateError } = await supabase
      .from('portfolio_entries')
      .delete()
      .eq('investment_id', investment_id)
      .gte('entry_date', `${targetDate}T00:00:00Z`)
      .lte('entry_date', `${targetDate}T23:59:59Z`);

    if (deleteDuplicateError) {
      console.warn('[v0] Warning deleting duplicate entries:', deleteDuplicateError);
    }

    // Insert entry tracking both value and invested_amount
    const valFloat = parseFloat(value);
    const invFloat = invested_amount !== undefined ? parseFloat(invested_amount) : valFloat;

    const { data: entry, error: insertError } = await supabase
      .from('portfolio_entries')
      .insert([
        {
          investment_id,
          entry_date,
          value: valFloat,
          invested_amount: invFloat,
          description: description || null,
        },
      ])
      .select()
      .single();

    if (insertError) throw insertError;

    // Trigger strategy calculation in background
    fetch(`${request.nextUrl.origin}/api/calculate-strategy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }).catch((err) => console.error('[v0] Background strategy calculation error:', err));

    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    console.error('[v0] POST /api/entries error:', error);
    return NextResponse.json(
      { error: 'Failed to create entry' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids, value, invested_amount, action } = body;

    if (!ids || !Array.isArray(ids)) {
      return NextResponse.json(
        { error: 'Missing required fields: ids (array)' },
        { status: 400 }
      );
    }

    if (action === 'delete') {
      const { error } = await supabase
        .from('portfolio_entries')
        .delete()
        .in('id', ids);

      if (error) throw error;
      return NextResponse.json({ success: true, message: 'Entries deleted in bulk' });
    }

    // Update entries
    const updateData: any = {};
    if (value !== undefined) updateData.value = parseFloat(value);
    if (invested_amount !== undefined) updateData.invested_amount = parseFloat(invested_amount);

    const { error } = await supabase
      .from('portfolio_entries')
      .update(updateData)
      .in('id', ids);

    if (error) throw error;

    return NextResponse.json({ success: true, message: 'Entries updated in bulk' });
  } catch (error) {
    console.error('[v0] PATCH /api/entries bulk error:', error);
    return NextResponse.json(
      { error: 'Failed to perform bulk operation' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { error } = await supabase
      .from('portfolio_entries')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all rows

    if (error) throw error;
    return NextResponse.json({ success: true, message: 'All entries deleted successfully' });
  } catch (error) {
    console.error('[v0] DELETE /api/entries error:', error);
    return NextResponse.json(
      { error: 'Failed to delete all entries' },
      { status: 500 }
    );
  }
}
