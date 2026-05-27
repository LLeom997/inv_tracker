'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useInvestments, usePortfolio } from '@/hooks/use-portfolio';
import { AudioRecorder } from '@/lib/audio-recorder';
import { Loader2, Mic, Square, Check, RefreshCw, Volume2, Calendar, AlertTriangle, Info } from 'lucide-react';
import { INVESTMENT_TYPES } from '@/lib/investment-types';
import { formatCurrency } from '@/lib/utils';

interface VoiceInvestmentButtonProps {
  onSuccess?: () => void;
}

interface ExtractedAsset {
  investmentType: string;
  investmentName: string;
  value: number;            // Current value
  investedAmount: number;   // Invested capital
  description: string;
  entryDate: string | null;
}

export function VoiceInvestmentButton({ onSuccess }: VoiceInvestmentButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [step, setStep] = useState<'idle' | 'recording' | 'review_transcription' | 'review_metadata'>('idle');
  const [recordingDuration, setRecordingDuration] = useState(0);

  // Multiple entries confirmation state
  const [extractedAssets, setExtractedAssets] = useState<ExtractedAsset[]>([]);
  const [currentAssetIndex, setCurrentAssetIndex] = useState(0);

  // Active form state tracking both current value and invested amount
  const [metadata, setMetadata] = useState({
    investmentName: '',
    investmentType: 'Bank Account',
    value: 0,
    investedAmount: 0,
    entryDate: '',
    description: '',
  });

  const [dateDefaultedNotice, setDateDefaultedNotice] = useState(false);
  const [abnormalChangeWarning, setAbnormalChangeWarning] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createNewInvestment, setCreateNewInvestment] = useState(true);
  const [selectedInvestmentId, setSelectedInvestmentId] = useState('');

  const recorderRef = useRef<AudioRecorder>(new AudioRecorder());
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  
  // Persistent refs for continuous transcription accumulation across pauses and restarts
  const isRecordingRef = useRef(false);
  const accumulatedTextRef = useRef('');
  const currentSessionFinalRef = useRef('');
  
  const { toast } = useToast();
  const { investments, mutate: mutateInvestments } = useInvestments();
  const { mutate: mutatePortfolio } = usePortfolio();

  // Keep recording state ref in sync to guide SpeechRecognition auto-restarting
  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  // Initialize Speech Recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-IN';

        rec.onresult = (event: any) => {
          let sessionFinal = '';
          let sessionInterim = '';

          for (let i = 0; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              sessionFinal += transcript + ' ';
            } else {
              sessionInterim += transcript;
            }
          }

          // FIX: Prefix the results with the accumulated text from prior speech recognition sessions
          const prefix = accumulatedTextRef.current ? accumulatedTextRef.current + ' ' : '';
          const combined = (prefix + sessionFinal + sessionInterim).trim();
          if (combined) {
            setTranscription(combined);
          }

          currentSessionFinalRef.current = sessionFinal;
        };

        // FIX: Autorestart transcription & merge session texts when browser cuts recognition on silence
        rec.onend = () => {
          if (currentSessionFinalRef.current) {
            accumulatedTextRef.current = (accumulatedTextRef.current + ' ' + currentSessionFinalRef.current).trim();
            currentSessionFinalRef.current = '';
          }

          if (isRecordingRef.current) {
            try {
              rec.start();
            } catch (err) {
              console.warn('[Voice Add] Speech auto-restart blocked or already running:', err);
            }
          }
        };

        rec.onerror = (err: any) => {
          console.warn('[Voice Add] Speech recognition warning:', err.error);
        };

        recognitionRef.current = rec;
      }
    }
  }, []);

  // Duration Timer
  useEffect(() => {
    if (isRecording) {
      setRecordingDuration(0);
      timerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  // Abnormal change detection trigger on value / investedAmount / selectedAsset change
  useEffect(() => {
    const targetId = createNewInvestment ? '' : selectedInvestmentId;
    if (!targetId || !investments) {
      setAbnormalChangeWarning(null);
      return;
    }

    const matchedAsset = investments.find((inv: any) => inv.id === targetId);
    if (!matchedAsset || matchedAsset.currentValue === undefined || matchedAsset.currentValue === 0) {
      setAbnormalChangeWarning(null);
      return;
    }

    const previousValue = parseFloat(matchedAsset.currentValue);
    const newValue = metadata.value || metadata.investedAmount;

    if (previousValue > 0 && newValue > 0) {
      const pctDiff = Math.abs(newValue - previousValue) / previousValue;
      if (pctDiff > 0.5) { // 50% deviation threshold
        const changeDir = newValue > previousValue ? 'increase' : 'decrease';
        setAbnormalChangeWarning(
          `Abnormal Change Detected: The proposed amount (₹${newValue.toLocaleString('en-IN')}) is a ${(pctDiff * 100).toFixed(0)}% ${changeDir} compared to your previous asset record of ${formatCurrency(previousValue)}. Please verify.`
        );
      } else {
        setAbnormalChangeWarning(null);
      }
    } else {
      setAbnormalChangeWarning(null);
    }
  }, [metadata.value, metadata.investedAmount, selectedInvestmentId, createNewInvestment, investments]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      resetState();
    }
  };

  const resetState = () => {
    if (isRecording) {
      stopAllRecordingMedia();
    }
    setIsRecording(false);
    setIsProcessing(false);
    setTranscription('');
    setStep('idle');
    setRecordingDuration(0);
    setExtractedAssets([]);
    setCurrentAssetIndex(0);
    clearActiveForm();
  };

  const clearActiveForm = () => {
    setMetadata({
      investmentName: '',
      investmentType: 'Bank Account',
      value: 0,
      investedAmount: 0,
      entryDate: '',
      description: '',
    });
    setCreateNewInvestment(true);
    setSelectedInvestmentId('');
    setDateDefaultedNotice(false);
    setAbnormalChangeWarning(null);
    accumulatedTextRef.current = '';
    currentSessionFinalRef.current = '';
  };

  const stopAllRecordingMedia = () => {
    try {
      isRecordingRef.current = false;
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      recorderRef.current.stopRecording().catch(() => {});
    } catch (e) {}
  };

  const handleStartRecording = async () => {
    setTranscription('');
    accumulatedTextRef.current = '';
    currentSessionFinalRef.current = '';
    setStep('recording');
    setIsRecording(true);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch (err) {}
    }

    try {
      await recorderRef.current.startRecording();
    } catch (err) {}

    toast({
      title: 'Listening...',
      description: 'Describe details (e.g. "I invested 50k in HDFC Mutual Fund, current value is 55k")',
      variant: 'default',
    });
  };

  const handleStopRecording = async () => {
    if (!isRecording) return;
    setIsRecording(false);
    setIsProcessing(true);
    setStep('review_transcription');

    let audioBlob: Blob | null = null;
    try {
      isRecordingRef.current = false;
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      audioBlob = await recorderRef.current.stopRecording();
    } catch (err) {}

    setIsProcessing(false);

    if (!transcription && audioBlob) {
      handleProcessAudio(audioBlob);
    }
  };

  const handleProcessAudio = async (blob: Blob) => {
    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append('audio', blob, 'recording.webm');

      const response = await fetch('/api/process-voice-investment', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error('Transcription failed.');

      const result = await response.json();
      if (result.transcription) setTranscription(result.transcription);
      if (result.extractedInvestments) {
        setExtractedAssets(result.extractedInvestments);
        setCurrentAssetIndex(0);
        loadAssetToForm(result.extractedInvestments[0]);
        setStep('review_metadata');
      }
    } catch (error) {
      toast({
        title: 'Error transcribing',
        description: 'Failed to transcribe audio file automatically.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcessTextTranscription = async () => {
    if (!transcription.trim()) return;
    setIsProcessing(true);
    try {
      const response = await fetch('/api/process-voice-investment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcription }),
      });

      if (!response.ok) throw new Error('Extraction failed.');

      const result = await response.json();
      if (result.extractedInvestments && result.extractedInvestments.length > 0) {
        setExtractedAssets(result.extractedInvestments);
        setCurrentAssetIndex(0);
        loadAssetToForm(result.extractedInvestments[0]);
        setStep('review_metadata');
      } else {
        throw new Error('No investments found');
      }
    } catch (error) {
      toast({
        title: 'Parsing Error',
        description: 'Failed to parse entries automatically. Please set them up manually.',
        variant: 'destructive',
      });
      const fallbackList = [{
        investmentName: 'Voice Investment',
        investmentType: 'Custom',
        value: 0,
        investedAmount: 0,
        description: `Voice input: "${transcription}"`,
        entryDate: null,
      }];
      setExtractedAssets(fallbackList);
      setCurrentAssetIndex(0);
      loadAssetToForm(fallbackList[0]);
      setStep('review_metadata');
    } finally {
      setIsProcessing(false);
    }
  };

  const loadAssetToForm = (asset: ExtractedAsset) => {
    const dateNotGiven = !asset.entryDate;
    const formattedDate = dateNotGiven 
      ? new Date().toISOString().split('T')[0] 
      : asset.entryDate as string;

    setMetadata({
      investmentName: asset.investmentName || '',
      investmentType: mapToSupportedTypes(asset.investmentType),
      value: asset.value || 0,
      investedAmount: asset.investedAmount || asset.value || 0,
      entryDate: formattedDate,
      description: asset.description || '',
    });

    setDateDefaultedNotice(dateNotGiven);

    if (investments && investments.length > 0) {
      const match = investments.find(
        (inv: any) => inv.name.toLowerCase() === (asset.investmentName || '').toLowerCase()
      );
      if (match) {
        setCreateNewInvestment(false);
        setSelectedInvestmentId(match.id);
      } else {
        setCreateNewInvestment(true);
        setSelectedInvestmentId('');
      }
    } else {
      setCreateNewInvestment(true);
      setSelectedInvestmentId('');
    }
  };

  const mapToSupportedTypes = (typeStr: string): string => {
    const types = ['Bank Account', 'Mutual Fund', 'Equity', 'Crypto', 'Real Estate', 'Custom'];
    const found = types.find((t) => t.toLowerCase() === (typeStr || '').toLowerCase());
    return found || 'Custom';
  };

  const handleConfirmAndSaveActive = async () => {
    if (createNewInvestment && !metadata.investmentName.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please specify the investment name.',
        variant: 'destructive',
      });
      return;
    }

    if (!createNewInvestment && !selectedInvestmentId) {
      toast({
        title: 'Validation Error',
        description: 'Please select an existing investment asset.',
        variant: 'destructive',
      });
      return;
    }

    if (!metadata.entryDate) {
      toast({
        title: 'Validation Error',
        description: 'Please pick a valid transaction date.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let investmentId = selectedInvestmentId;

      if (createNewInvestment) {
        const invResponse = await fetch('/api/investments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: metadata.investmentName,
            type: metadata.investmentType,
            description: metadata.description || 'Logged via Voice Assistant',
          }),
        });

        if (!invResponse.ok) {
          const errData = await invResponse.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to create new investment asset.');
        }
        const newInv = await invResponse.json();
        investmentId = newInv.id;
      }

      const fullDateTime = `${metadata.entryDate}T${new Date().toTimeString().split(' ')[0]}Z`;
      const entryResponse = await fetch('/api/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investment_id: investmentId,
          entry_date: fullDateTime,
          value: metadata.value,
          invested_amount: metadata.investedAmount,
          description: metadata.description || `Voice input transaction`,
        }),
      });

      if (!entryResponse.ok) {
        const errData = await entryResponse.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to log entry values.');
      }

      toast({
        title: `Logged successfully! (${currentAssetIndex + 1}/${extractedAssets.length})`,
        description: `Saved records for ${metadata.investmentName}.`,
        variant: 'success',
      });

      const nextIndex = currentAssetIndex + 1;
      if (nextIndex < extractedAssets.length) {
        setCurrentAssetIndex(nextIndex);
        loadAssetToForm(extractedAssets[nextIndex]);
      } else {
        mutateInvestments();
        mutatePortfolio();
        onSuccess?.();
        setIsOpen(false);
        resetState();

        setTimeout(() => {
          mutatePortfolio();
        }, 2000);
      }
    } catch (err) {
      toast({
        title: 'Save Failed',
        description: err instanceof Error ? err.message : 'Error logging entry.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        variant="outline"
        className="border-primary/45 hover:border-primary bg-primary/5 hover:bg-primary/10 transition-all font-semibold gap-2"
      >
        <Mic className="h-4 w-4 text-primary animate-pulse" />
        Voice Add (₹)
      </Button>

      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[480px] p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
              <Mic className="h-6 w-6 text-primary" />
              Advanced Voice Assistant
            </DialogTitle>
            <DialogDescription>
              Add multiple entries at once. Track both invested capital and current valuations. Smart guard rails detect abnormal shifts.
            </DialogDescription>
          </DialogHeader>

          {/* Step 1: Idle state */}
          {step === 'idle' && (
            <div className="flex flex-col items-center justify-center py-10 space-y-6">
              <div className="relative">
                <div className="absolute inset-0 bg-primary/20 rounded-full blur-lg animate-ping" />
                <Button
                  onClick={handleStartRecording}
                  size="lg"
                  className="relative h-20 w-20 rounded-full bg-primary hover:bg-primary/90 text-white flex items-center justify-center shadow-lg"
                >
                  <Mic className="h-8 w-8" />
                </Button>
              </div>
              <div className="text-center">
                <p className="font-semibold text-foreground">Start Speaking</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-[320px]">
                  Describe multiple assets: *"I invested 50k in HDFC Bank today, and bought index funds worth 1 lakh which is now 1.2 lakhs"*
                </p>
              </div>
            </div>
          )}

          {/* Step 2: Recording State */}
          {step === 'recording' && (
            <div className="flex flex-col items-center justify-center py-8 space-y-6">
              <div className="flex items-end justify-center gap-[4px] h-14 w-full">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((bar, index) => (
                  <div
                    key={index}
                    className="w-[3px] bg-primary rounded-full animate-bounce"
                    style={{
                      height: `${Math.max(10, bar * 5)}%`,
                      animationDelay: `${index * 0.05}s`,
                      animationDuration: '0.6s',
                    }}
                  />
                ))}
              </div>

              <div className="text-center space-y-2">
                <p className="text-xl font-bold text-red-500 flex items-center justify-center gap-2">
                  <span className="h-3 w-3 bg-red-500 rounded-full animate-ping" />
                  Listening... {formatDuration(recordingDuration)}
                </p>
                <div className="bg-muted/50 rounded-lg p-3 max-h-[80px] overflow-y-auto text-sm text-foreground italic max-w-[380px] w-full">
                  {transcription || 'Capturing voice...'}
                </div>
              </div>

              <Button
                onClick={handleStopRecording}
                variant="destructive"
                size="lg"
                className="rounded-full px-6 flex items-center gap-2"
              >
                <Square className="h-4 w-4 fill-white" />
                Stop Recording
              </Button>
            </div>
          )}

          {/* Step 3: Review Transcript */}
          {step === 'review_transcription' && (
            <div className="space-y-4 py-3">
              <Label className="font-semibold">Review Transcription</Label>
              <Textarea
                value={transcription}
                onChange={(e) => setTranscription(e.target.value)}
                placeholder="Transcribed words appear here..."
                className="min-h-[100px] text-base leading-relaxed"
                disabled={isProcessing}
              />
              <div className="flex justify-between items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => setStep('idle')}
                  disabled={isProcessing}
                  className="flex-1"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Redo Recording
                </Button>
                <Button
                  onClick={handleProcessTextTranscription}
                  disabled={isProcessing || !transcription.trim()}
                  className="flex-1"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      Process Entries
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Wizard / Review Metadata */}
          {step === 'review_metadata' && extractedAssets.length > 0 && (
            <div className="space-y-4 py-1">
              {/* Stepper Progress bar */}
              <div className="flex items-center justify-between border-b pb-2 mb-1">
                <span className="text-xs font-bold text-primary uppercase tracking-wider">
                  Reviewing Item {currentAssetIndex + 1} of {extractedAssets.length}
                </span>
                <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold">
                  {Math.round(((currentAssetIndex + 1) / extractedAssets.length) * 100)}% Complete
                </span>
              </div>

              {/* Progress dots */}
              <div className="flex gap-1.5 justify-center py-1">
                {extractedAssets.map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      i === currentAssetIndex
                        ? 'w-8 bg-primary'
                        : i < currentAssetIndex
                        ? 'w-2 bg-green-500'
                        : 'w-2 bg-muted'
                    }`}
                  />
                ))}
              </div>

              {/* Warnings & Notices */}
              {dateDefaultedNotice && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 flex gap-2 items-start text-xs text-blue-800">
                  <Info className="h-4 w-4 mt-0.5 flex-shrink-0 text-blue-600" />
                  <div>
                    <span className="font-bold">Date Defaulted:</span> Date was not mentioned in speech, so it has been pre-filled with **Today's Date**. Change it if needed.
                  </div>
                </div>
              )}

              {abnormalChangeWarning && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex gap-2 items-start text-xs text-amber-800 animate-pulse">
                  <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0 text-amber-600" />
                  <div>
                    <span className="font-bold">Check values:</span> {abnormalChangeWarning}
                  </div>
                </div>
              )}

              {/* Asset Configuration */}
              <div className="bg-muted/40 p-3 rounded-lg border space-y-3">
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="radio"
                      checked={createNewInvestment}
                      onChange={() => setCreateNewInvestment(true)}
                      className="text-primary focus:ring-primary h-3.5 w-3.5"
                    />
                    Add as New Asset
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="radio"
                      checked={!createNewInvestment}
                      onChange={() => setCreateNewInvestment(false)}
                      className="text-primary focus:ring-primary h-3.5 w-3.5"
                    />
                    Log entry on existing asset
                  </label>
                </div>

                {!createNewInvestment ? (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Select Existing Asset</Label>
                    <Select
                      value={selectedInvestmentId}
                      onValueChange={setSelectedInvestmentId}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="Select an investment" />
                      </SelectTrigger>
                      <SelectContent>
                        {investments?.map((inv: any) => (
                          <SelectItem key={inv.id} value={inv.id}>
                            {inv.name} ({inv.type})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Asset Name *</Label>
                      <Input
                        type="text"
                        value={metadata.investmentName}
                        onChange={(e) => setMetadata({ ...metadata, investmentName: e.target.value })}
                        placeholder="e.g. Reliance Shares"
                        className="h-8"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Asset Type *</Label>
                      <Select
                        value={metadata.investmentType}
                        onValueChange={(val) => setMetadata({ ...metadata, investmentType: val })}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {INVESTMENT_TYPES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>

              {/* Dual Value tracking: Invested vs Valuation */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Invested Capital (₹) *</Label>
                  <Input
                    type="number"
                    value={metadata.investedAmount === 0 ? '' : metadata.investedAmount}
                    onChange={(e) => setMetadata({ ...metadata, investedAmount: parseFloat(e.target.value) || 0 })}
                    placeholder="Capital put in"
                    className="h-8 font-semibold border-primary/20 bg-primary/[0.01]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Current Valuation (₹) *</Label>
                  <Input
                    type="number"
                    value={metadata.value === 0 ? '' : metadata.value}
                    onChange={(e) => setMetadata({ ...metadata, value: parseFloat(e.target.value) || 0 })}
                    placeholder="Current evaluation"
                    className="h-8 font-semibold border-green-200 bg-green-50/[0.01]"
                  />
                </div>
              </div>

              {/* Date & Note details */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Transaction Date *
                  </Label>
                  <Input
                    type="date"
                    value={metadata.entryDate}
                    onChange={(e) => setMetadata({ ...metadata, entryDate: e.target.value })}
                    className="h-8"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Description / Note</Label>
                  <Input
                    type="text"
                    value={metadata.description}
                    onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                    placeholder="e.g. Added via voice assistant"
                    className="h-8"
                  />
                </div>
              </div>

              <DialogFooter className="pt-2 flex gap-2">
                {currentAssetIndex > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      const prevIndex = currentAssetIndex - 1;
                      setCurrentAssetIndex(prevIndex);
                      loadAssetToForm(extractedAssets[prevIndex]);
                    }}
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    Previous Asset
                  </Button>
                )}
                <Button
                  onClick={handleConfirmAndSaveActive}
                  disabled={isSubmitting}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Logging...
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      {currentAssetIndex === extractedAssets.length - 1
                        ? 'Finish & Save All'
                        : 'Save & Next'}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
