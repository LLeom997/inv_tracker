# Portfolio Tracker - Setup Guide

Welcome to your Portfolio Tracker! Follow these steps to get everything up and running.

## Prerequisites

- Supabase project connected (should already be set up)
- OpenRouter API key (optional but recommended for AI strategy generation)
- Node.js and pnpm installed

## Setup Steps

### 1. Initialize the Database

You need to create the required tables in Supabase. Follow these steps:

1. Go to your [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Go to **SQL Editor** in the left sidebar
4. Click **New Query**
5. Copy and paste the SQL below:

```sql
-- Create investments table
CREATE TABLE IF NOT EXISTS investments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('Bank Account', 'Mutual Fund', 'Equity', 'Crypto', 'Real Estate', 'Custom')),
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Create portfolio_entries table
CREATE TABLE IF NOT EXISTS portfolio_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  entry_date TIMESTAMP NOT NULL,
  value DECIMAL(15, 2) NOT NULL CHECK (value >= 0),
  description TEXT,
  created_at TIMESTAMP DEFAULT now()
);

-- Create portfolio_snapshots table
CREATE TABLE IF NOT EXISTS portfolio_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date TIMESTAMP NOT NULL,
  total_portfolio_value DECIMAL(15, 2) NOT NULL,
  irr DECIMAL(10, 4),
  strategy_recommendation TEXT,
  portfolio_data_summary JSONB,
  created_at TIMESTAMP DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_portfolio_entries_investment_id ON portfolio_entries(investment_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_entries_entry_date ON portfolio_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_snapshot_date ON portfolio_snapshots(snapshot_date DESC);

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
```

6. Click **Run** (or press Ctrl+Enter)
7. You should see a confirmation message. The tables are now created!

### 2. Add OpenRouter API Key (Optional but Recommended)

To enable AI-powered investment strategy generation:

1. Get your API key from [OpenRouter](https://openrouter.ai)
2. In v0, go to Settings (top right) → **Vars**
3. Add a new environment variable:
   - **Key:** `OPENROUTER_API_KEY`
   - **Value:** Your OpenRouter API key
4. Save and redeploy

Without this key, the app will show placeholder strategies based on your portfolio data.

## Using the App

### Add an Investment

1. Click the **"Add Investment"** button in the header
2. Fill in:
   - **Investment Type**: Choose from Bank Account, Mutual Fund, Equity, Crypto, Real Estate, or Custom
   - **Investment Name**: e.g., "Savings Account", "VTSAX", "Apple Shares"
   - **Description** (optional): Add any notes
3. Click **Add Investment**

### Log a Portfolio Entry

1. Click the **"Log Entry"** button
2. Fill in:
   - **Investment**: Select the investment to update
   - **Date**: The date you're recording (not today's date if logging historical data)
   - **Time** (optional): Specific time if you want precision
   - **Value**: The current balance for this investment
   - **Notes** (optional): Any additional context
3. Click **Log Entry**

The app will automatically:
- Calculate your portfolio's Internal Rate of Return (IRR)
- Generate an AI-powered investment strategy (if OpenRouter key is set)
- Update your dashboard with the latest metrics

### View Your Portfolio

**Dashboard Tab:**
- Key metrics (Total Value, IRR, Number of Assets)
- Asset allocation pie chart
- Portfolio value trend over time
- Recent activity

**History Tab:**
- Complete table of all entries
- Filter by investment type
- Sort by date or value
- Delete entries if needed

**Strategy Tab:**
- Current portfolio composition
- Latest IRR calculation
- AI-generated investment strategy
- Option to regenerate strategy

## IRR Calculation Explained

The app calculates Internal Rate of Return (IRR) based on your dated portfolio entries:

- **What it measures**: The annualized return rate of your portfolio
- **How it works**: Compares net cash flows (deposits/withdrawals) to your current portfolio value
- **Why it matters**: Shows whether your investments are generating positive or negative returns

**Important notes:**
- You need at least 2 dated entries for accurate IRR calculation
- Early entries may show extreme values due to small datasets (this is normal)
- IRR improves in accuracy as you log more entries over time

## Troubleshooting

### "Failed to create investment" error
- Check that the Supabase tables were created successfully
- Verify your Supabase credentials are correct
- Check browser console for more details

### Empty dashboard
- You need to add at least one investment and one entry to see data
- The dashboard shows metrics once you have entries

### Strategy not generating
- Ensure OPENROUTER_API_KEY is set in your environment variables
- The placeholder strategy will show if the API key is missing
- Check that you have valid portfolio entries first

## Tips for Best Results

1. **Log regularly**: Monthly updates work well for tracking trends
2. **Be consistent**: Log all your investments on the same day each month
3. **Use descriptions**: Add notes about significant changes or market events
4. **Monitor your IRR**: A positive IRR indicates your portfolio is growing
5. **Review strategies**: Check the AI strategy recommendations periodically

## Support

If you encounter issues:

1. Check that all environment variables are set correctly
2. Verify Supabase tables exist and have data
3. Try reloading the page
4. Clear your browser cache
5. Check the browser console (F12) for error messages

Enjoy tracking your investments!
