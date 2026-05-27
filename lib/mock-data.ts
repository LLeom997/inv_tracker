// Mock data for demo purposes
export const mockInvestments = [
  {
    id: '1',
    type: 'Bank Account',
    name: 'Emergency Savings',
    description: 'High-yield savings account',
    created_at: '2024-01-15T10:00:00Z',
  },
  {
    id: '2',
    type: 'Mutual Fund',
    name: 'Index Fund 500',
    description: 'S&P 500 Index Fund',
    created_at: '2024-02-20T14:30:00Z',
  },
  {
    id: '3',
    type: 'Equity',
    name: 'Tech Stocks',
    description: 'Portfolio of tech companies',
    created_at: '2024-03-10T09:15:00Z',
  },
];

export const mockEntries = [
  {
    id: '1',
    investment_id: '1',
    value: 50000,
    entry_date: '2024-01-15T10:00:00Z',
    created_at: '2024-01-15T10:00:00Z',
  },
  {
    id: '2',
    investment_id: '1',
    value: 52500,
    entry_date: '2024-02-15T10:00:00Z',
    created_at: '2024-02-15T10:00:00Z',
  },
  {
    id: '3',
    investment_id: '1',
    value: 55000,
    entry_date: '2024-03-15T10:00:00Z',
    created_at: '2024-03-15T10:00:00Z',
  },
  {
    id: '4',
    investment_id: '2',
    value: 30000,
    entry_date: '2024-02-20T14:30:00Z',
    created_at: '2024-02-20T14:30:00Z',
  },
  {
    id: '5',
    investment_id: '2',
    value: 32500,
    entry_date: '2024-03-20T14:30:00Z',
    created_at: '2024-03-20T14:30:00Z',
  },
  {
    id: '6',
    investment_id: '3',
    value: 25000,
    entry_date: '2024-03-10T09:15:00Z',
    created_at: '2024-03-10T09:15:00Z',
  },
  {
    id: '7',
    investment_id: '3',
    value: 28500,
    entry_date: '2024-04-10T09:15:00Z',
    created_at: '2024-04-10T09:15:00Z',
  },
];

export const mockPortfolioSnapshot = {
  total_value: 168000,
  irr: 15.2,
  created_at: '2024-04-10T15:00:00Z',
};

export const mockStrategy = {
  id: '1',
  created_at: '2024-04-10T15:00:00Z',
  strategy: `## Portfolio Analysis & Strategy

### Current Allocation
- **Bank Account**: 32.7% ($55,000)
- **Mutual Fund**: 19.3% ($32,500)
- **Equity**: 16.9% ($28,500)

### Portfolio Health
Your portfolio shows strong growth with an **IRR of 15.2%**, demonstrating healthy returns across all asset classes. The diversification across savings, mutual funds, and equities provides a good balance of stability and growth.

### Recommendations

#### 1. **Optimize Asset Allocation**
- Consider increasing equity exposure to 25-30% for better growth potential
- Current equity position may be conservative given your IRR performance
- Target: Rebalance to a 30-40-30 (Equity-MutualFund-Savings) split

#### 2. **Risk Management**
- Your emergency fund (32.7%) is well-positioned
- Consider maintaining 3-6 months of expenses in the savings account
- The mutual fund allocation provides good middle-ground stability

#### 3. **Diversification Opportunities**
- Explore adding REITs or bonds for additional diversification
- Consider cryptocurrency allocation (5-10%) if risk tolerance allows
- International funds could reduce geographic concentration risk

#### 4. **Action Items (Next 3 Months)**
- Monitor quarterly returns to track against your 15.2% IRR target
- Rebalance if any position exceeds 40% of portfolio
- Consider dollar-cost averaging into higher-growth investments
- Review expense ratios across mutual funds to minimize costs

### Risk Profile
**Current Risk Level**: Moderate
- Growth potential is strong
- Adequate safety net with savings allocation
- Consider increasing risk if long-term investment horizon (10+ years)

---
*Strategy generated on April 10, 2024 based on current portfolio data.*`,
};

export const useMockData = () => {
  return {
    investments: mockInvestments,
    entries: mockEntries,
    portfolio: mockPortfolioSnapshot,
    strategy: mockStrategy,
  };
};
