# Portfolio Tracker

A sophisticated web application for tracking multiple investment types and generating AI-powered investment strategies. Track your bank accounts, mutual funds, equities, and other investments while getting personalized strategy recommendations powered by OpenRouter's language models.

## Features

### 📊 Investment Tracking
- Support for multiple investment types: Bank Accounts, Mutual Funds, Equities, Cryptocurrency, Real Estate, and Custom
- Track balances over time with dated entries
- Capture investment snapshots with timestamps
- Store notes and descriptions for each entry

### 📈 Portfolio Analytics
- **Dashboard View**: Key metrics, asset allocation pie chart, and portfolio value trends
- **History Table**: Complete entry history with filtering, sorting, and deletion options
- **Strategy View**: AI-generated investment strategy based on your portfolio composition

### 🤖 AI-Powered Insights
- Automatic IRR (Internal Rate of Return) calculation from dated cash flows
- AI-generated investment strategy recommendations including:
  - Portfolio risk assessment
  - Diversification analysis
  - Rebalancing recommendations
  - Performance metrics and action items
- Strategy regeneration on demand

### 💾 Data Management
- Real-time data synchronization via Supabase
- Automatic strategy calculation after each new entry
- Historical snapshot storage for tracking recommendations over time

## Tech Stack

- **Frontend**: Next.js 16 with React 19, TypeScript
- **UI**: shadcn/ui components with Tailwind CSS
- **Database**: Supabase (PostgreSQL)
- **LLM**: OpenRouter (supports multiple AI models)
- **Data Fetching**: SWR for client-side caching and synchronization
- **Visualization**: Recharts for charts and graphs

## Getting Started

### Installation

1. Clone or open this project in v0
2. Install dependencies:
   ```bash
   pnpm install
   ```

3. Set up environment variables (already set by v0 if connected to Supabase):
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Initialize the database** - Follow the setup guide in [SETUP.md](./SETUP.md)

5. Add OpenRouter API key (optional):
   - Get a key from [OpenRouter](https://openrouter.ai)
   - Add to environment variables: `OPENROUTER_API_KEY`

6. Run the development server:
   ```bash
   pnpm dev
   ```

7. Open [http://localhost:3000](http://localhost:3000) in your browser

## Usage

### Add Investment Types
Click "Add Investment" to create a new investment type you want to track.

### Log Entries
Click "Log Entry" to record a balance/value for any investment on a specific date.

### View Analytics
Use the three tabs to explore:
- **Dashboard**: Overview and charts
- **History**: Detailed entry history
- **Strategy**: AI-generated recommendations

### Generate Strategies
The app automatically generates strategies when you add new entries. Use the "Regenerate" button to create a fresh analysis anytime.

## Project Structure

```
app/
├── api/              # API routes for CRUD operations
│   ├── investments/  # Investment management
│   ├── entries/      # Portfolio entry logging
│   ├── portfolio-summary/  # Aggregated data endpoint
│   └── calculate-strategy/ # IRR + AI strategy generation
├── components/       # React components
│   ├── MetricsCards.tsx
│   ├── AssetAllocationChart.tsx
│   ├── PortfolioTrendChart.tsx
│   ├── RecentActivity.tsx
│   ├── HistoryTable.tsx
│   ├── StrategyView.tsx
│   ├── AddInvestmentForm.tsx
│   └── AddEntryForm.tsx
└── page.tsx         # Main dashboard with tab navigation

lib/
├── supabase.ts      # Supabase client and types
├── irr-calculator.ts # IRR calculation logic
├── openrouter.ts    # OpenRouter API integration
└── utils.ts         # Utility functions

hooks/
└── use-portfolio.ts  # SWR hooks for data fetching
```

## IRR Calculation

The Internal Rate of Return (IRR) is calculated using the Newton-Raphson method on your dated cash flows:

- **Input**: Dated portfolio entries (dates and values)
- **Processing**: Converts to net cash flows (changes from previous entry)
- **Output**: Annualized percentage return

### Example:
```
Date 1: $10,000 (initial investment)
Date 2: $11,000 (growth of $1,000)
Date 3: $12,200 (additional growth)
Result: ~18.3% IRR
```

The more entries you log over longer time periods, the more accurate the IRR calculation becomes.

## AI Strategy Generation

When you log a new entry, the app:
1. Calculates your current IRR
2. Analyzes asset allocation and concentration
3. Sends portfolio data to OpenRouter
4. Receives strategic recommendations
5. Stores the strategy in historical snapshots

The strategy includes:
- Risk assessment based on asset types
- Diversification analysis
- Recommended rebalancing actions
- Performance evaluation
- Actionable next steps

## API Reference

### POST /api/investments
Create a new investment type.

**Body:**
```json
{
  "type": "bank_account|mutual_fund|equity|crypto|real_estate|custom",
  "name": "Investment Name",
  "description": "Optional description"
}
```

### POST /api/entries
Log a new portfolio entry.

**Body:**
```json
{
  "investment_id": "uuid",
  "entry_date": "2026-05-28T10:30:00Z",
  "value": 5000.50,
  "description": "Optional notes"
}
```

Automatically triggers strategy calculation in the background.

### GET /api/portfolio-summary
Get complete portfolio data including metrics, entries, and latest strategy.

**Response:**
```json
{
  "totalPortfolioValue": 50000,
  "numberOfInvestments": 3,
  "latestIRR": 15.75,
  "lastUpdated": "2026-05-28T...",
  "assetBreakdown": [...],
  "recentEntries": [...],
  "chartData": [...],
  "latestStrategy": "..."
}
```

## Configuration

### Supported Investment Types
- `bank_account`: Bank accounts and savings accounts
- `mutual_fund`: Mutual funds and index funds
- `equity`: Individual stocks and shares
- `crypto`: Cryptocurrencies and digital assets
- `real_estate`: Property and real estate investments
- `custom`: Any other investment type

### OpenRouter Models
The app uses `openai/gpt-4o-mini` by default (cost-effective). You can change this in `lib/openrouter.ts`:

```typescript
model: 'openai/gpt-4o-mini' // or other supported models
```

## Security Notes

- **No user authentication**: This is a single-user personal app
- **RLS enabled**: Row Level Security policies allow full access (adjust if adding multi-user support)
- **API keys**: Store securely in environment variables, never commit to version control
- **Data**: All data stored in Supabase PostgreSQL database

## Development

### Running Tests
```bash
pnpm test
```

### Building for Production
```bash
pnpm build
```

### Type Checking
```bash
pnpm tsc --noEmit
```

## Contributing

This is a personal portfolio tracker. Modifications and customizations are welcome!

## Future Enhancements

Potential features for future versions:
- Multi-user support with authentication
- Portfolio comparison and benchmarking
- Advanced tax reporting
- Dividend tracking
- Rebalancing alerts
- Export to CSV/PDF
- Mobile app version
- Dark/light theme toggle

## License

This project is provided as-is for personal use.

## Support

For setup help, see [SETUP.md](./SETUP.md)

For issues or questions:
1. Check the troubleshooting section in SETUP.md
2. Verify all environment variables are set
3. Ensure Supabase tables are created
4. Check browser console for error messages

---

**Built with Next.js, Supabase, and OpenRouter**
