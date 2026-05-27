import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseKey);

// Type definitions for database tables
export interface Investment {
  id: string;
  type: 'bank_account' | 'mutual_fund' | 'equity' | 'crypto' | 'real_estate' | 'custom';
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface PortfolioEntry {
  id: string;
  investment_id: string;
  entry_date: string;
  value: number;
  description: string | null;
  created_at: string;
}

export interface PortfolioSnapshot {
  id: string;
  snapshot_date: string;
  total_portfolio_value: number;
  irr: number | null;
  strategy_recommendation: string | null;
  portfolio_data_summary: any;
  created_at: string;
}

export type Database = {
  public: {
    Tables: {
      investments: {
        Row: Investment;
        Insert: Omit<Investment, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Investment, 'id' | 'created_at'>>;
      };
      portfolio_entries: {
        Row: PortfolioEntry;
        Insert: Omit<PortfolioEntry, 'id' | 'created_at'>;
        Update: Partial<Omit<PortfolioEntry, 'id' | 'created_at'>>;
      };
      portfolio_snapshots: {
        Row: PortfolioSnapshot;
        Insert: Omit<PortfolioSnapshot, 'id' | 'created_at'>;
        Update: Partial<Omit<PortfolioSnapshot, 'id' | 'created_at'>>;
      };
    };
  };
};
