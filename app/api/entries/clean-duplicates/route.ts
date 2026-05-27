import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    // 1. Fetch all entries sorted by entry_date and created_at ascending
    const { data: entries, error } = await supabase
      .from('portfolio_entries')
      .select('id, investment_id, entry_date, created_at')
      .order('entry_date', { ascending: true });

    if (error) throw error;

    if (!entries || entries.length === 0) {
      return NextResponse.json({ success: true, message: 'No entries found.', deletedCount: 0 });
    }

    // 2. Identify duplicates (keep only the latest one per asset per day)
    const seen = new Map<string, string>(); // Key: investment_id_YYYY-MM-DD -> ID
    const toDelete: string[] = [];

    // Since they are ordered ascending, the last one seen is the newest one.
    // If a key is seen again, we mark the *previous* seen ID for deletion, and update 'seen' to the newer one.
    for (const entry of entries) {
      const dateStr = new Date(entry.entry_date).toISOString().split('T')[0];
      const key = `${entry.investment_id}_${dateStr}`;

      if (seen.has(key)) {
        const olderId = seen.get(key)!;
        toDelete.push(olderId);
      }
      seen.set(key, entry.id);
    }

    // 3. Delete the older duplicates in bulk if any exist
    if (toDelete.length > 0) {
      const { error: deleteError } = await supabase
        .from('portfolio_entries')
        .delete()
        .in('id', toDelete);

      if (deleteError) throw deleteError;
    }

    // Trigger strategy calculation in background to update metrics
    fetch(`${request.nextUrl.origin}/api/calculate-strategy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }).catch((err) => console.error('[Clean Duplicates] Background strategy error:', err));

    return NextResponse.json({
      success: true,
      message: `Successfully cleaned up ${toDelete.length} older duplicate entries!`,
      deletedCount: toDelete.length,
    });
  } catch (error) {
    console.error('[Clean Duplicates] Error executing scan:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to clean duplicate entries' },
      { status: 500 }
    );
  }
}
