'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2, MessageSquare, Send, Sparkles, HelpCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

// Local self-contained custom markdown parser for rich styled HTML rendering
function renderMarkdown(md: string) {
  if (!md) return null;

  const lines = md.split('\n');
  return (
    <div className="space-y-1 text-sm text-foreground leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        // 1. Headings
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={idx} className="text-sm font-bold mt-4 mb-2 text-foreground flex items-center border-b pb-0.5 dark:text-green-400">
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={idx} className="text-base font-bold mt-5 mb-2 text-green-700 dark:text-green-400 border-b pb-0.5">
              {trimmed.slice(3)}
            </h3>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={idx} className="text-xl font-bold mt-6 mb-3 text-green-700 dark:text-green-400 border-b-2 pb-1">
              {trimmed.slice(2)}
            </h2>
          );
        }

        // 2. Bold text formatter
        const formatBoldText = (text: string) => {
          const parts = text.split('**');
          return parts.map((part, i) => {
            if (i % 2 === 1) {
              return <strong key={i} className="font-extrabold text-foreground">{part}</strong>;
            }
            return part;
          });
        };

        // 3. Bullet points
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <li key={idx} className="list-disc ml-5 mb-1 text-xs text-muted-foreground">
              {formatBoldText(trimmed.slice(2))}
            </li>
          );
        }

        // 4. Horizontal rules
        if (trimmed === '---') {
          return <hr key={idx} className="my-4 border-t border-muted" />;
        }

        // 5. Empty space
        if (trimmed === '') {
          return <div key={idx} className="h-1" />;
        }

        // 6. Default paragraph
        return (
          <p key={idx} className="text-xs text-muted-foreground mb-1">
            {formatBoldText(line)}
          </p>
        );
      })}
    </div>
  );
}

const PRESET_QUESTIONS = [
  'How safe is my portfolio risk profile?',
  'Is my asset diversification adequate?',
  'How can I optimize my annual IRR return?',
];

export function AIAdvisor() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isSending, setIsSending] = useState(false);
  const { toast } = useToast();

  const handleAsk = async (textToSend?: string) => {
    const activeQuestion = textToSend || question;
    if (!activeQuestion.trim()) return;

    setIsSending(true);
    setAnswer('');
    try {
      const response = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: activeQuestion }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to communicate with the AI.');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No readable body stream found.');

      const decoder = new TextDecoder();
      let doneReading = false;
      let accumulated = '';

      while (!doneReading) {
        const { value, done } = await reader.read();
        doneReading = done;
        if (value) {
          const chunk = decoder.decode(value, { stream: !done });
          accumulated += chunk;
          setAnswer(accumulated);
        }
      }
    } catch (e) {
      toast({
        title: 'Advisor Error',
        description: e instanceof Error ? e.message : 'Could not contact portfolio advisor.',
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Card className="p-6 border-green-600/20 shadow-lg relative overflow-hidden bg-gradient-to-br from-background via-background to-green-500/5">
      {/* Decorative background glow */}
      <div className="absolute top-0 right-0 w-36 h-36 bg-green-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between mb-5 border-b pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-green-600 dark:text-green-400" />
          <div>
            <h3 className="text-base font-bold text-foreground flex items-center gap-1.5">
              Antigravity AI Advisor
              <span className="text-[9px] uppercase font-extrabold bg-green-500/10 text-green-700 px-1.5 py-0.5 rounded-full dark:text-green-400 border border-green-500/20">
                PRO AI
              </span>
            </h3>
            <p className="text-[10px] text-muted-foreground mt-0.5">Instant wealth consulting & portfolio checkups</p>
          </div>
        </div>
        <MessageSquare className="h-5 w-5 text-muted-foreground opacity-40" />
      </div>

      {/* Chat Output Answer */}
      {answer ? (
        <Card className="p-4 bg-muted/20 border border-green-600/10 mb-5 max-h-[300px] overflow-y-auto animate-fadeIn leading-relaxed">
          {renderMarkdown(answer)}
        </Card>
      ) : isSending ? (
        <Card className="p-12 bg-muted/10 border border-dashed rounded-lg mb-5 flex flex-col items-center justify-center gap-3 animate-pulse">
          <Loader2 className="h-6 w-6 animate-spin text-green-600" />
          <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
            Consulting Wealth AI & recalculating logs...
          </p>
        </Card>
      ) : (
        <div className="bg-muted/10 rounded-lg p-5 border border-dashed border-muted-foreground/10 text-center mb-5">
          <HelpCircle className="h-8 w-8 text-muted-foreground/45 mx-auto mb-2" />
          <p className="text-xs font-semibold text-muted-foreground">
            Ask any question about your net wealth, cash reserves, IRR, risk profile, or diversification.
          </p>
        </div>
      )}

      {/* Recommended Questions Templates */}
      <div className="space-y-2 mb-5">
        <p className="text-[9px] uppercase font-bold tracking-wider text-muted-foreground">Quick Portfolio Inquiries</p>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => {
                setQuestion(q);
                handleAsk(q);
              }}
              disabled={isSending}
              className="text-[10px] font-bold text-left px-2.5 py-1.5 rounded-full border bg-background/60 hover:bg-green-500/5 hover:border-green-600/30 text-muted-foreground hover:text-green-700 dark:hover:text-green-400 transition-all cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Input Form Box */}
      <div className="flex gap-2 items-center">
        <Input
          type="text"
          placeholder="Ask a question about your allocations, growth or risk..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
          disabled={isSending}
          className="flex-1 h-10 border-primary/10 text-xs shadow-inner"
        />
        <Button
          onClick={() => handleAsk()}
          disabled={isSending || !question.trim()}
          className="bg-green-600 hover:bg-green-700 text-white font-bold h-10 w-10 p-0 flex items-center justify-center"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  );
}
