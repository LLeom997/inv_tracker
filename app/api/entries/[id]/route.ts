import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const { error } = await supabase
      .from('portfolio_entries')
      .delete()
      .eq('id', id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[v0] DELETE /api/entries/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to delete entry' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { value, invested_amount, entry_date, description } = body;

    const updateData: any = {};
    if (value !== undefined) updateData.value = parseFloat(value);
    if (invested_amount !== undefined) updateData.invested_amount = parseFloat(invested_amount);
    if (entry_date !== undefined) updateData.entry_date = entry_date;
    if (description !== undefined) updateData.description = description;

    const { data, error } = await supabase
      .from('portfolio_entries')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    console.error('[v0] PUT /api/entries/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to update entry' },
      { status: 500 }
    );
  }
}
