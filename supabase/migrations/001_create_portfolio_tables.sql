-- Create investments table
CREATE TABLE investments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('bank_account', 'mutual_fund', 'equity', 'crypto', 'real_estate', 'custom')),
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Create portfolio_entries table
CREATE TABLE portfolio_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  entry_date TIMESTAMP NOT NULL,
  value DECIMAL(15, 2) NOT NULL CHECK (value >= 0),
  description TEXT,
  created_at TIMESTAMP DEFAULT now()
);

-- Create portfolio_snapshots table (stores IRR and strategy at each calculation point)
CREATE TABLE portfolio_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date TIMESTAMP NOT NULL,
  total_portfolio_value DECIMAL(15, 2) NOT NULL,
  irr DECIMAL(10, 4),
  strategy_recommendation TEXT,
  portfolio_data_summary JSONB,
  created_at TIMESTAMP DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_portfolio_entries_investment_id ON portfolio_entries(investment_id);
CREATE INDEX idx_portfolio_entries_entry_date ON portfolio_entries(entry_date);
CREATE INDEX idx_portfolio_snapshots_snapshot_date ON portfolio_snapshots(snapshot_date DESC);

-- Enable RLS (Row Level Security) - single user, allow all operations
ALTER TABLE investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolio_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolio_snapshots ENABLE ROW LEVEL SECURITY;

-- Create policies (single-user app, so allow all)
CREATE POLICY "Allow all operations on investments" ON investments
  USING (true) WITH CHECK (true);

CREATE POLICY "Allow all operations on portfolio_entries" ON portfolio_entries
  USING (true) WITH CHECK (true);

CREATE POLICY "Allow all operations on portfolio_snapshots" ON portfolio_snapshots
  USING (true) WITH CHECK (true);
