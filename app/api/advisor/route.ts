import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { calculateIRR, rateToPercentage, extractCashFlows } from '@/lib/irr-calculator';
import { askAdvisorAI } from '@/lib/openrouter';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { question } = body;

    if (!question || typeof question !== 'string') {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    // 1. Fetch investments
    const { data: investments, error: investmentsError } = await supabase
      .from('investments')
      .select('id, type, name');

    if (investmentsError) throw investmentsError;

    // Proactively heal incorrect classifications of Kaustubh in the database
    for (const inv of (investments || [])) {
      if (inv.name.toLowerCase() === 'kaustubh' && inv.type === 'Bank Account') {
        inv.type = 'Mutual Fund';
        await supabase
          .from('investments')
          .update({ type: 'Mutual Fund' })
          .eq('id', inv.id);
        console.log('[v0] Successfully updated Kaustubh classification to Mutual Fund');
      }
    }

    if (!investments || investments.length === 0) {
      return NextResponse.json({ error: 'No investments logged yet.' }, { status: 400 });
    }

    // 2. Fetch entries
    const { data: entries, error: entriesError } = await supabase
      .from('portfolio_entries')
      .select('*')
      .order('entry_date', { ascending: true });

    if (entriesError) throw entriesError;

    if (!entries || entries.length === 0) {
      return NextResponse.json({ error: 'No entries found.' }, { status: 400 });
    }

    // 3. Find latest entry date across all entries to isolate current valuations
    const dates = entries.map((e) => new Date(e.entry_date).getTime());
    const maxDate = new Date(Math.max(...dates));
    const latestDateStr = maxDate.toISOString().split('T')[0];

    const latestDateEntries = entries.filter((e) => e.entry_date.startsWith(latestDateStr));

    // 4. Calculate total portfolio value and details
    let totalPortfolioValue = 0;
    const assetDetails: Record<
      string,
      { name: string; type: string; value: number }
    > = {};

    investments.forEach((inv) => {
      const invEntries = latestDateEntries.filter((e) => e.investment_id === inv.id);
      if (invEntries.length > 0) {
        const latestValue = parseFloat(invEntries[invEntries.length - 1].value);
        totalPortfolioValue += latestValue;
        assetDetails[inv.id] = {
          name: inv.name,
          type: inv.type,
          value: latestValue,
        };
      }
    });

    // 5. Calculate IRR
    const dateMap = new Map<string, number>();
    entries.forEach((entry) => {
      const dateStr = new Date(entry.entry_date).toISOString().split('T')[0];
      const current = dateMap.get(dateStr) || 0;
      dateMap.set(dateStr, current + entry.value);
    });

    const portfolioByDate = Array.from(dateMap.entries())
      .map(([dateStr, totalValue]) => ({
        entryDate: new Date(dateStr),
        totalValue,
      }))
      .sort((a, b) => a.entryDate.getTime() - b.entryDate.getTime());

    const cashFlows = extractCashFlows(portfolioByDate);
    const irrDecimal = calculateIRR(cashFlows);
    const irrPercentage = rateToPercentage(irrDecimal);

    // 6. Get recent activities context
    const recentEntries = entries
      .slice(-10)
      .map((e) => {
        const inv = investments.find((i) => i.id === e.investment_id);
        return {
          date: new Date(e.entry_date).toLocaleDateString(),
          investmentName: inv?.name || 'Unknown',
          value: e.value,
        };
      });

    // 7. Format PortfolioData summary
    const portfolioData = {
      totalValue: totalPortfolioValue,
      irr: irrPercentage,
      assets: Object.values(assetDetails).map((asset) => ({
        ...asset,
        percentage: totalPortfolioValue > 0 ? (asset.value / totalPortfolioValue) * 100 : 0,
      })).sort((a, b) => b.value - a.value),
      recentEntries,
    };

    // 8. Generate and stream the answer in real-time
    const apiKey = process.env.OPENROUTER_API_KEY;
    const assetsText = portfolioData.assets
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
Total Net Wealth: ₹${portfolioData.totalValue.toLocaleString('en-IN')}
Annual IRR: ${portfolioData.irr !== null ? portfolioData.irr.toFixed(2) + '%' : 'Need more logs to calculate'}
Number of Assets: ${portfolioData.assets.length}

CURRENT ALLOCATIONS:
${assetsText}

QUESTION: "${question}"`;

    if (!apiKey) {
      const answer = generateSimpleAdvisorResponse(portfolioData, question);
      const words = answer.split(' ');
      const fallbackStream = new ReadableStream({
        async start(controller) {
          for (const word of words) {
            controller.enqueue(new TextEncoder().encode(word + ' '));
            await new Promise((r) => setTimeout(r, 20)); // Mimic fluid typing
          }
          controller.close();
        },
      });
      return new Response(fallbackStream, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }

    const openrouterResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://portfolio-tracker.vercel.app',
        'X-Title': 'Portfolio Tracker',
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        messages: [{ role: 'user', content: systemInstructions }],
        temperature: 0.5,
        max_tokens: 1000,
        stream: true,
      }),
    });

    if (!openrouterResponse.ok) {
      throw new Error(`OpenRouter streaming API failed: ${openrouterResponse.statusText}`);
    }

    const stream = new ReadableStream({
      async start(controller) {
        const reader = openrouterResponse.body?.getReader();
        if (!reader) {
          controller.close();
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data:')) continue;
              if (trimmed === 'data: [DONE]') continue;

              try {
                const json = JSON.parse(trimmed.slice(5).trim());
                const content = json.choices?.[0]?.delta?.content || '';
                if (content) {
                  controller.enqueue(new TextEncoder().encode(content));
                }
              } catch (e) {
                // Ignore incomplete JSON chunks
              }
            }
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
      },
    });
  } catch (error) {
    console.error('[Advisor API] Error in Q&A execution:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Advisor failed to generate a response' },
      { status: 500 }
    );
  }
}

function generateSimpleAdvisorResponse(portfolio: any, question: string): string {
  const q = question.toLowerCase();
  let analysis = `### AI Advisor Response (Static Offline Mode)
*Note: Add \`OPENROUTER_API_KEY\` to your environment variables to unlock real-time GPT-4o-mini financial consulting.*

Based on your current portfolio valuation of **₹${portfolio.totalValue.toLocaleString('en-IN')}** across **${portfolio.assets.length}** assets:

`;

  if (q.includes('risk') || q.includes('safe')) {
    const bankPct = portfolio.assets.filter((a: any) => a.type === 'Bank Account').reduce((s: number, c: any) => s + c.percentage, 0);
    const eqPct = portfolio.assets.filter((a: any) => a.type === 'Equity').reduce((s: number, c: any) => s + c.percentage, 0);
    analysis += `* **Risk Assessment**: Your current cash/bank percentage is **${bankPct.toFixed(1)}%**. A higher cash cushion lowers overall risk, while equity at **${eqPct.toFixed(1)}%** provides growth.
* **Diversification**: You are spread across **${new Set(portfolio.assets.map((a: any) => a.type)).size}** asset classes. Consider increasing mutual fund exposure to manage volatility.`;
  } else if (q.includes('irr') || q.includes('return') || q.includes('profit')) {
    analysis += `* **Returns Status**: Your annualized return (IRR) is **${portfolio.irr !== null ? portfolio.irr.toFixed(2) + '%' : 'calculating...'}**.
* **Action Item**: Ensure you double-click values in the **History** tab to enter your historical *invested capital* so the IRR math can compute your exact performance curves accurately.`;
  } else {
    analysis += `* **Portfolio Breakdown**: Your biggest asset is **${portfolio.assets[0]?.name || 'unknown'}** representing **${portfolio.assets[0]?.percentage.toFixed(1) || '0'}%** of your total capital.
* **Next Steps**: Monitor your cash allocation across HDFC, BOM, and other liquid bank accounts. Keep regular entries to draw clean trends.`;
  }

  return analysis;
}
