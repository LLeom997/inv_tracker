import { NextRequest, NextResponse } from 'next/server';

interface ExtractedRow {
  investmentName: string;
  investedAmount: number;
  value: number;
  entryDate?: string;
}

const CUSTOM_VOCABULARY = [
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
  'HDFC',
  'BOM',
  'SBI',
  'RBL'
];

// Helper to format date strings like "13-Jan-2026" to "2026-01-13"
function parseCustomDate(dateStr: string): string | undefined {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d.toISOString().split('T')[0];
  }
  return undefined;
}

// Parses both copy-pasted TSV sheets and custom JSON data structures (single object or array of objects)
function parsePastedData(rawText: string): { entries: ExtractedRow[]; parsedDate?: string } {
  let trimmed = rawText.trim();

  // Strip trailing commas (e.g. if copied from a larger array chunk)
  if (trimmed.endsWith(',')) {
    trimmed = trimmed.slice(0, -1).trim();
  }

  // Wrap comma-separated sequential objects into a JSON array if they aren't already wrapped in [ ]
  if (trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    if (trimmed.includes('},\n') || trimmed.includes('}, \n') || trimmed.includes('},')) {
      trimmed = `[${trimmed}]`;
    }
  }

  const cleanNum = (val: any) => {
    if (val === undefined || val === null) return 0;
    if (typeof val === 'number') return val;
    const clean = String(val).replace(/[^\d.-]/g, '');
    return parseFloat(clean) || 0;
  };

  // 1. Detect and parse the specific JSON format (single object or array)
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      const parsed = JSON.parse(trimmed);
      const entries: ExtractedRow[] = [];
      let parsedDate: string | undefined;

      const processSingleObject = (obj: any) => {
        const itemDate = obj.date ? parseCustomDate(obj.date) : undefined;
        if (itemDate && !parsedDate) {
          parsedDate = itemDate;
        }

        // Process portfolio items
        if (Array.isArray(obj.portfolio)) {
          for (const item of obj.portfolio) {
            if (!item.Entity || item.Entity.toLowerCase() === 'total') continue;

            let name = item.Entity;
            for (const vocab of CUSTOM_VOCABULARY) {
              if (item.Entity.toLowerCase() === vocab.toLowerCase()) {
                name = vocab;
                break;
              }
            }

            const invested = cleanNum(item.Invested);
            const current = item.Current !== undefined ? cleanNum(item.Current) : invested;

            entries.push({
              investmentName: name,
              investedAmount: invested,
              value: current,
              entryDate: itemDate,
            });
          }
        }

        // Process bank balances
        if (Array.isArray(obj.bank_balances)) {
          for (const bank of obj.bank_balances) {
            if (!bank.Bank) continue;

            let name = bank.Bank;
            for (const vocab of CUSTOM_VOCABULARY) {
              if (bank.Bank.toLowerCase() === vocab.toLowerCase()) {
                name = vocab;
                break;
              }
            }

            const bal = cleanNum(bank.Balance);
            entries.push({
              investmentName: name,
              investedAmount: bal,
              value: bal,
              entryDate: itemDate,
            });
          }
        }
      };

      if (Array.isArray(parsed)) {
        for (const obj of parsed) {
          processSingleObject(obj);
        }
      } else {
        processSingleObject(parsed);
      }

      return { entries, parsedDate };
    } catch (e) {
      console.warn('[Bulk Import] Pasted text looked like JSON but parsing failed, falling back to sheet parser:', e);
    }
  }

  // 2. Default to TSV/Sheet parser
  const parsedRows = parseSheetLocal(rawText);
  return { entries: parsedRows };
}

// Parses copy-pasted spreadsheet lines
function parseSheetLocal(rawText: string): ExtractedRow[] {
  const lines = rawText.split('\n');
  const results: ExtractedRow[] = [];

  for (let line of lines) {
    line = line.trim();
    if (!line) continue;

    const lowerLine = line.toLowerCase();
    if (lowerLine.includes('asset name') || lowerLine.includes('invested amount') || lowerLine.includes('total')) {
      continue;
    }

    const columns = line.split(/\t| {2,}/);
    if (columns.length >= 2) {
      const rawName = columns[0].trim();
      
      let name = rawName;
      for (const vocab of CUSTOM_VOCABULARY) {
        if (rawName.toLowerCase() === vocab.toLowerCase()) {
          name = vocab;
          break;
        }
      }

      const cleanNum = (str: string) => {
        if (!str) return 0;
        const clean = str.replace(/[^\d.]/g, '');
        return parseFloat(clean) || 0;
      };

      const invested = cleanNum(columns[1]);
      const current = columns.length >= 3 ? cleanNum(columns[2]) : invested;

      results.push({
        investmentName: name,
        investedAmount: invested,
        value: current,
      });
    }
  }

  return results;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { rawText, date } = body;

    if (!rawText) {
      return NextResponse.json(
        { error: 'Missing required field: rawText' },
        { status: 400 }
      );
    }

    console.log('[Bulk Import] Parsing pasted text data...');
    const { entries, parsedDate } = parsePastedData(rawText);
    console.log('[Bulk Import] Extracted entries count:', entries.length);

    return NextResponse.json({
      success: true,
      entries,
      date: parsedDate || date || new Date().toISOString().split('T')[0],
    });
  } catch (error) {
    console.error('[Bulk Import] Error processing bulk sheet:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to parse sheet data' },
      { status: 500 }
    );
  }
}
