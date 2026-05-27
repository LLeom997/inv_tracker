/**
 * OpenRouter LLM client for generating investment strategy recommendations
 */

export interface PortfolioData {
  totalValue: number;
  irr: number | null;
  assets: Array<{
    name: string;
    type: string;
    value: number;
    percentage: number;
  }>;
  recentEntries: Array<{
    date: string;
    investmentName: string;
    value: number;
  }>;
}

export async function generateInvestmentStrategy(
  portfolio: PortfolioData
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    console.warn('[v0] OPENROUTER_API_KEY not set, returning placeholder strategy');
    return generatePlaceholderStrategy(portfolio);
  }

  const prompt = formatStrategyPrompt(portfolio);

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://portfolio-tracker.vercel.app',
        'X-Title': 'Portfolio Tracker',
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini', // Cost-effective model for strategy analysis
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('[v0] OpenRouter API error:', error);
      return generatePlaceholderStrategy(portfolio);
    }

    const data = await response.json();
    return data.choices[0].message.content || generatePlaceholderStrategy(portfolio);
  } catch (error) {
    console.error('[v0] Error calling OpenRouter:', error);
    return generatePlaceholderStrategy(portfolio);
  }
}

function formatStrategyPrompt(portfolio: PortfolioData): string {
  const assetsText = portfolio.assets
    .map(
      (asset) =>
        `- ${asset.name} (${asset.type}): $${asset.value.toFixed(2)} (${asset.percentage.toFixed(1)}%)`
    )
    .join('\n');

  const recentText = portfolio.recentEntries
    .slice(-5)
    .map(
      (entry) =>
        `- ${entry.date}: ${entry.investmentName} - $${entry.value.toFixed(2)}`
    )
    .join('\n');

  return `You are a professional financial advisor. Analyze the following portfolio and provide strategic investment recommendations.

PORTFOLIO SUMMARY
=================
Total Portfolio Value: $${portfolio.totalValue.toFixed(2)}
Annual IRR (Internal Rate of Return): ${portfolio.irr !== null ? portfolio.irr.toFixed(2) + '%' : 'Calculating...'}
Number of Assets: ${portfolio.assets.length}

CURRENT ASSET ALLOCATION
========================
${assetsText}

RECENT ENTRIES (Last 5)
=======================
${recentText}

Please provide detailed investment strategy recommendations covering:

1. **Portfolio Risk Assessment**: Evaluate the overall risk profile based on current allocation and asset types.

2. **Diversification Analysis**: Comment on the diversification of the portfolio. Are there concentration risks? Missing asset classes?

3. **Rebalancing Recommendations**: If needed, suggest specific rebalancing actions with target percentages.

4. **Next Investment Priorities**: What should the user prioritize in their next investment decisions?

5. **Performance Metrics**: Analyze the IRR performance and what it suggests about investment effectiveness.

6. **Action Items**: List 3-5 concrete, actionable steps the user should consider taking.

Format your response clearly with headers and bullet points for easy scanning.`;
}

function generatePlaceholderStrategy(portfolio: PortfolioData): string {
  const irrText =
    portfolio.irr !== null
      ? `Your portfolio is generating an IRR of ${portfolio.irr.toFixed(2)}% annually.`
      : 'Your portfolio needs more historical data to calculate IRR accurately.';

  return `# Investment Strategy Recommendation

## Portfolio Overview
Your current portfolio is valued at $${portfolio.totalValue.toFixed(2)} across ${portfolio.assets.length} investment${portfolio.assets.length !== 1 ? 's' : ''}.

${irrText}

## Current Allocation
${portfolio.assets.map((a) => `- **${a.name}** (${a.type}): ${a.percentage.toFixed(1)}%`).join('\n')}

## Recommendations
*Note: Strategy generation requires OpenRouter API key. Add OPENROUTER_API_KEY to your environment variables in Settings > Vars for personalized AI-powered recommendations.*

In the meantime, consider:
1. Review your asset allocation across investment types
2. Ensure adequate diversification across different sectors
3. Monitor your IRR performance over time
4. Consider your risk tolerance and time horizon
5. Evaluate if your current allocation aligns with your financial goals`;
}

export async function askAdvisorAI(
  portfolio: PortfolioData,
  question: string
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    console.warn('[v0] OPENROUTER_API_KEY not set, returning simple analysis');
    return generateSimpleAdvisorResponse(portfolio, question);
  }

  const assetsText = portfolio.assets
    .map(
      (asset) =>
        `- ${asset.name} (${asset.type}): ₹${asset.value.toLocaleString('en-IN')} (${asset.percentage.toFixed(1)}%)`
    )
    .join('\n');

  const systemInstructions = `You are "Antigravity AI Advisor", a state-of-the-art wealth management advisor.
Analyze the user's portfolio data and answer their specific question about their portfolio.
Guidelines:
1. Answer in SHORT, keeping the length concise but highly valuable.
2. Use RICH MARKDOWN formatting (bold text, bullet points, numbered lists, distinct headers).
3. Be professional, direct, and actionable.
4. All currency amounts should be in Indian Rupees (₹) using lakh/crore scale where helpful.

USER'S PORTFOLIO:
Total Net Wealth: ₹${portfolio.totalValue.toLocaleString('en-IN')}
Annual IRR: ${portfolio.irr !== null ? portfolio.irr.toFixed(2) + '%' : 'Need more logs to calculate'}
Number of Assets: ${portfolio.assets.length}

CURRENT ALLOCATIONS:
${assetsText}

QUESTION: "${question}"`;

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://portfolio-tracker.vercel.app',
        'X-Title': 'Portfolio Tracker',
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: systemInstructions,
          },
        ],
        temperature: 0.5,
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('[Advisor API] OpenRouter error:', error);
      return generateSimpleAdvisorResponse(portfolio, question);
    }

    const data = await response.json();
    return data.choices[0].message.content || generateSimpleAdvisorResponse(portfolio, question);
  } catch (error) {
    console.error('[Advisor API] Exception calling OpenRouter:', error);
    return generateSimpleAdvisorResponse(portfolio, question);
  }
}

function generateSimpleAdvisorResponse(portfolio: PortfolioData, question: string): string {
  const q = question.toLowerCase();
  let analysis = `### AI Advisor Response (Static Offline Mode)
*Note: Add \`OPENROUTER_API_KEY\` to your environment variables to unlock real-time GPT-4o-mini financial consulting.*

Based on your current portfolio valuation of **₹${portfolio.totalValue.toLocaleString('en-IN')}** across **${portfolio.assets.length}** assets:

`;

  if (q.includes('risk') || q.includes('safe')) {
    const bankPct = portfolio.assets.filter(a => a.type === 'Bank Account').reduce((s, c) => s + c.percentage, 0);
    const eqPct = portfolio.assets.filter(a => a.type === 'Equity').reduce((s, c) => s + c.percentage, 0);
    analysis += `* **Risk Assessment**: Your current cash/bank percentage is **${bankPct.toFixed(1)}%**. A higher cash cushion lowers overall risk, while equity at **${eqPct.toFixed(1)}%** provides growth.
* **Diversification**: You are spread across **${new Set(portfolio.assets.map(a => a.type)).size}** asset classes. Consider increasing mutual fund exposure to manage volatility.`;
  } else if (q.includes('irr') || q.includes('return') || q.includes('profit')) {
    analysis += `* **Returns Status**: Your annualized return (IRR) is **${portfolio.irr !== null ? portfolio.irr.toFixed(2) + '%' : 'calculating...'}**.
* **Action Item**: Ensure you double-click values in the **History** tab to enter your historical *invested capital* so the IRR math can compute your exact performance curves accurately.`;
  } else {
    analysis += `* **Portfolio Breakdown**: Your biggest asset is **${portfolio.assets[0]?.name || 'unknown'}** representing **${portfolio.assets[0]?.percentage.toFixed(1) || '0'}%** of your total capital.
* **Next Steps**: Monitor your cash allocation across HDFC, BOM, and other liquid bank accounts. Keep regular entries to draw clean trends.`;
  }

  return analysis;
}
