/**
 * Initialize the Supabase database with required tables
 * Run with: npx ts-node scripts/init-db.ts
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function initializeDatabase() {
  try {
    console.log('Initializing Supabase database...');

    // Check if tables exist
    const { data: tables, error: listError } = await supabase
      .from('investments')
      .select('count')
      .limit(1);

    if (listError && listError.code === 'PGRST116') {
      console.log('Tables not found. Creating them now...');

      // Create investments table
      const createInvestmentsSQL = `
        CREATE TABLE IF NOT EXISTS investments (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          type TEXT NOT NULL CHECK (type IN ('bank_account', 'mutual_fund', 'equity', 'crypto', 'real_estate', 'custom')),
          name TEXT NOT NULL,
          description TEXT,
          created_at TIMESTAMP DEFAULT now(),
          updated_at TIMESTAMP DEFAULT now()
        );
      `;

      // Create portfolio_entries table
      const createEntriesSQL = `
        CREATE TABLE IF NOT EXISTS portfolio_entries (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
          entry_date TIMESTAMP NOT NULL,
          value DECIMAL(15, 2) NOT NULL CHECK (value >= 0),
          description TEXT,
          created_at TIMESTAMP DEFAULT now()
        );
      `;

      // Create portfolio_snapshots table
      const createSnapshotsSQL = `
        CREATE TABLE IF NOT EXISTS portfolio_snapshots (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          snapshot_date TIMESTAMP NOT NULL,
          total_portfolio_value DECIMAL(15, 2) NOT NULL,
          irr DECIMAL(10, 4),
          strategy_recommendation TEXT,
          portfolio_data_summary JSONB,
          created_at TIMESTAMP DEFAULT now()
        );
      `;

      // Create indexes
      const createIndexesSQL = `
        CREATE INDEX IF NOT EXISTS idx_portfolio_entries_investment_id ON portfolio_entries(investment_id);
        CREATE INDEX IF NOT EXISTS idx_portfolio_entries_entry_date ON portfolio_entries(entry_date);
        CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_snapshot_date ON portfolio_snapshots(snapshot_date DESC);
      `;

      // Enable RLS
      const enableRLSSQL = `
        ALTER TABLE investments ENABLE ROW LEVEL SECURITY;
        ALTER TABLE portfolio_entries ENABLE ROW LEVEL SECURITY;
        ALTER TABLE portfolio_snapshots ENABLE ROW LEVEL SECURITY;
      `;

      // Create policies
      const createPoliciesSQL = `
        CREATE POLICY "Allow all operations on investments" ON investments
          USING (true) WITH CHECK (true);
        CREATE POLICY "Allow all operations on portfolio_entries" ON portfolio_entries
          USING (true) WITH CHECK (true);
        CREATE POLICY "Allow all operations on portfolio_snapshots" ON portfolio_snapshots
          USING (true) WITH CHECK (true);
      `;

      // Execute SQL
      const sqlStatements = [
        createInvestmentsSQL,
        createEntriesSQL,
        createSnapshotsSQL,
        createIndexesSQL,
        enableRLSSQL,
        createPoliciesSQL,
      ];

      for (const sql of sqlStatements) {
        const { error } = await supabase.rpc('exec', { sql });
        if (error && error.code !== '42P07') {
          // 42P07 = relation already exists
          console.error('Error executing SQL:', error);
        }
      }

      console.log('Database initialization complete!');
    } else if (tables) {
      console.log('Tables already exist. Database is ready.');
    }
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
}

initializeDatabase();
