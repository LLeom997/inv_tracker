import { NextRequest, NextResponse } from 'next/server';

interface VoiceInvestmentData {
  investmentType: string;
  investmentName: string;
  value: number;            // Current value
  investedAmount: number;   // Invested capital
  description?: string;
  entryDate: string | null; // Null if not specified
}

// Custom vocabulary list to guide Whisper and LLM mapping
const CUSTOM_VOCABULARY = [
  'Net Wealth',
  'Per Month',
  'Zerodha EQ',
  'ZERODHA Funds',
  'Kaustubh',
  'Sharekhan',
  'Coin',
  'GROW EQ',
  'GROW MF',
  'Deposit Jade',
  'Smallcase',
  'IPhone',
  'Total',
  'HDFC',
  'BOM',
  'SBI',
  'RBL'
];

async function transcribeAudio(audioFile: File): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    console.log('[v0] OPENAI_API_KEY not set, using placeholder transcription');
    return 'I just purchased 50000 rupees of Zerodha EQ and also added 20000 in Kaustubh';
  }

  const formData = new FormData();
  formData.append('file', audioFile);
  formData.append('model', 'whisper-1');
  
  // Inject custom vocabulary into Whisper prompt to guide phonetic recognition
  formData.append('prompt', CUSTOM_VOCABULARY.join(', '));

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Failed to transcribe audio');
  }

  const result = await response.json();
  return result.text;
}

async function extractMultipleInvestments(transcription: string): Promise<VoiceInvestmentData[]> {
  if (!process.env.OPENROUTER_API_KEY) {
    console.log('[v0] OPENROUTER_API_KEY not set, using fallback parsing');
    return parseMultipleFallback(transcription);
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://portfolio-tracker.app',
        'X-Title': 'Portfolio Tracker Voice Input',
      },
      body: JSON.stringify({
        model: 'openai/gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: `You are a financial assistant that extracts investment information from user voice transcriptions.
The user may describe MULTIPLE separate investments in their statement. Extract all of them.
Return a JSON object containing a single key "investments" which is an array of objects.

VOCABULARY DICTIONARY:
The user regularly mentions a custom vocabulary list of asset names, platforms, and entities.
Even if the transcription has typos, phonetically similar words, or incorrect casing, map them to their correct counterparts:
- "Zerodha EQ" (often transcribes as: zero the eq, zero order eq, etc.)
- "ZERODHA Funds" (often transcribes as: zero index fund, zero default fund, etc.)
- "Kaustubh" (often transcribes as: cost tube, cause tube, cost double, etc.)
- "GROW EQ", "GROW MF" (often transcribes as: grow eq, group mf, etc.)
- "Deposit Jade" (often transcribes as: deposit jade, depository, etc.)
- "Smallcase" (often transcribes as: small case)
- "Sharekhan" (often transcribes as: share khan, share account, etc.)
- "Coin" (often transcribes as: coyn, coin, etc.)
- "IPhone", "Total", "Net Wealth", "Per Month"
- Bank acronyms: "HDFC", "BOM", "SBI", "RBL"

Each investment object in the array MUST contain:
- investmentType: one of [Bank Account, Mutual Fund, Equity, Crypto, Real Estate, Custom]
- investmentName: specific name of the investment (mapped strictly using the vocabulary dictionary above if similar words are matched)
- investedAmount: the capital invested in INR (number). Convert multipliers like "lakh" or "lakhs" to 100000, "crore" or "crores" to 10000000, "k" or "grand" to 1000, and "thousand" to 1000.
- value: the current valuation of the investment in INR (number). Default this to investedAmount if current value is not explicitly distinguished in speech.
- description: optional brief description
- entryDate: ISO date string (YYYY-MM-DD format). 
  CRITICAL: If the user DID NOT specify a date (e.g. "today", "yesterday", "last monday", "2026-05-15") for this specific transaction, set entryDate to null. DO NOT guess or default to today if no date reference is spoken.

Return ONLY valid JSON in the format: { "investments": [ { ... }, { ... } ] }`,
          },
          {
            role: 'user',
            content: `Extract all investment data from this transcription: "${transcription}"`,
          },
        ],
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      console.error('[v0] OpenRouter error:', await response.text());
      return parseMultipleFallback(transcription);
    }

    const result = await response.json();
    const content = result.choices?.[0]?.message?.content;

    if (!content) {
      return parseMultipleFallback(transcription);
    }

    try {
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed.investments)) {
        return parsed.investments.map((inv: any) => {
          const invested = parseFloat(inv.investedAmount) || parseFloat(inv.value) || 0;
          const current = parseFloat(inv.value) || invested || 0;
          return {
            investmentType: inv.investmentType || 'Custom',
            investmentName: inv.investmentName || 'Voice Investment',
            investedAmount: invested,
            value: current,
            description: inv.description || '',
            entryDate: inv.entryDate || null,
          };
        });
      }
      return parseMultipleFallback(transcription);
    } catch {
      return parseMultipleFallback(transcription);
    }
  } catch (error) {
    console.error('[v0] OpenRouter call failed:', error);
    return parseMultipleFallback(transcription);
  }
}

function parseMultipleFallback(transcription: string): VoiceInvestmentData[] {
  const lowerText = transcription.toLowerCase();
  const parts = transcription.split(/\band\b|\balso\b|\bthen\b/i);
  
  const results: VoiceInvestmentData[] = [];
  
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    
    const partLower = trimmed.toLowerCase();
    
    let investmentType = 'Custom';
    if (partLower.includes('stock') || partLower.includes('equity') || partLower.includes('share') || partLower.includes('shares')) investmentType = 'Equity';
    else if (partLower.includes('mutual fund') || partLower.includes('fund') || partLower.includes('sip') || partLower.includes('index')) investmentType = 'Mutual Fund';
    else if (partLower.includes('savings') || partLower.includes('account') || partLower.includes('bank') || partLower.includes('fd') || partLower.includes('deposit')) investmentType = 'Bank Account';
    else if (partLower.includes('crypto') || partLower.includes('bitcoin') || partLower.includes('ethereum')) investmentType = 'Crypto';
    else if (partLower.includes('real estate') || partLower.includes('property') || partLower.includes('land')) investmentType = 'Real Estate';
    
    const numMatch = partLower.match(/(?:rs\.?|inr|rupees|₹)?\s*([\d,]+(?:\.\d+)?)\s*(lakh|lakhs|crore|crores|thousand|k)?/i);
    let value = 1000;
    if (numMatch) {
      let baseVal = parseFloat(numMatch[1].replace(/,/g, ''));
      const multiplier = numMatch[2]?.toLowerCase();
      if (multiplier === 'lakh' || multiplier === 'lakhs') {
        baseVal *= 100000;
      } else if (multiplier === 'crore' || multiplier === 'crores') {
        baseVal *= 10000000;
      } else if (multiplier === 'thousand') {
        baseVal *= 1000;
      } else if (multiplier === 'k') {
        baseVal *= 1000;
      }
      value = baseVal;
    }
    
    // Fallback vocabulary check to map matched words
    let investmentName = 'Voice Investment';
    for (const word of CUSTOM_VOCABULARY) {
      if (partLower.includes(word.toLowerCase())) {
        investmentName = word;
        break;
      }
    }
    
    if (investmentName === 'Voice Investment') {
      const companyMatch = trimmed.match(/(?:stock|shares|fund|crypto|property|in)\s+([a-zA-Z\s&]+?)(?:\s+(?:today|tomorrow|yesterday|stock|fund|of|valued)|$)/i);
      investmentName = companyMatch ? companyMatch[1].trim() : 'Voice Investment';
    }
    
    let entryDate: string | null = null;
    if (partLower.includes('today')) {
      entryDate = new Date().toISOString().split('T')[0];
    } else if (partLower.includes('yesterday')) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      entryDate = yesterday.toISOString().split('T')[0];
    }
    
    results.push({
      investmentType,
      investmentName,
      investedAmount: value,
      value: value,
      description: `Voice fallback: "${trimmed.substring(0, 50)}"`,
      entryDate,
    });
  }
  
  return results.length > 0 ? results : [{
    investmentType: 'Custom',
    investmentName: 'Voice Investment',
    investedAmount: 1000,
    value: 1000,
    description: `Voice input: "${transcription}"`,
    entryDate: null,
  }];
}

export async function POST(request: NextRequest) {
  try {
    let transcription = '';

    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const body = await request.json();
      transcription = body.transcription || '';
    } else {
      const formData = await request.formData();
      const audioFile = formData.get('audio') as File;

      if (!audioFile) {
        return NextResponse.json(
          { error: 'No audio file or transcription provided' },
          { status: 400 }
        );
      }
      console.log('[v0] Transcribing audio...');
      transcription = await transcribeAudio(audioFile);
    }

    if (!transcription || transcription.trim() === '') {
      return NextResponse.json(
        { error: 'Empty transcription. Please record again or type your entry.' },
        { status: 400 }
      );
    }

    console.log('[v0] Transcription:', transcription);
    console.log('[v0] Extracting multiple investments...');
    const investments = await extractMultipleInvestments(transcription);
    console.log('[v0] Extracted list:', investments);

    return NextResponse.json({
      success: true,
      extractedInvestments: investments,
      transcription,
    });
  } catch (error) {
    console.error('[v0] Voice processing error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to process voice input' },
      { status: 500 }
    );
  }
}
