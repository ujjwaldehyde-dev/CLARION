import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Mic, Square, Play, Pause, RotateCcw, Sparkles, Globe, ArrowLeft, Loader2 } from 'lucide-react';

import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface AnalysisResult {
  overallScore: number;
  fluency: { score: number; feedback: string };
  pronunciation: { score: number; feedback: string };
  coherence: { score: number; feedback: string };
  grammar: { score: number; feedback: string };
  vocabulary: { score: number; feedback: string };
  emotional_tone: { score: number; feedback: string; label: string };
  suggestions: string[];
}

// Assuming SpeechAnalysis is the same as AnalysisResult for now, or a new type if defined elsewhere
type SpeechAnalysis = AnalysisResult;

interface SpeechHistoryItem {
  id: string;
  date: string;
  topic: string;
  score: number;
  language: string;
  transcript?: string;
}

const SpeechAnalyzer = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState<'topic' | 'recording' | 'analyzing' | 'results'>('topic');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState('en-US');
  const [recordingTime, setRecordingTime] = useState(0);
  const [analysis, setAnalysis] = useState<SpeechAnalysis | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);


  const {
    isListening,
    transcript,
    startListening,
    stopListening,
    resetTranscript,
    error: speechError
  } = useSpeechRecognition({
    language,
    onEnd: () => {
      // Optional: Auto-stop logic if needed
    }
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (speechError) {
      toast({
        title: 'Microphone Error',
        description: speechError,
        variant: 'destructive',
      });
    }
  }, [speechError, toast]);

  const handleStartRecording = () => {
    resetTranscript();
    startListening();
    setRecordingTime(0);
    setIsPaused(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    timerRef.current = setInterval(() => {
      setRecordingTime(prev => prev + 1);
    }, 1000);
  };

  const handlePauseRecording = () => {
    stopListening();
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setIsPaused(true);
  };

  const handleResumeRecording = () => {
    startListening();
    setIsPaused(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    timerRef.current = setInterval(() => {
      setRecordingTime(prev => prev + 1);
    }, 1000);
  };

  const handleStopRecording = () => {
    stopListening();
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setIsPaused(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const analyzeSpeech = async () => {
    if (!transcript.trim()) {
      toast({
        title: "No Speech Detected",
        description: "Please record something before analyzing.",
        variant: "destructive"
      });
      return;
    }

    setStep('analyzing');

    try {
      // In a real app, we would send the audio blob or the transcript to the backend.
      // Since we are using Web Speech API, we send the transcript.

      const { data, error } = await supabase.functions.invoke('analyze-speech', {
        body: {
          topic,
          transcript: transcript,
          duration: recordingTime,
          language
        }
      });

      if (error) throw error;

      console.log('Analysis response:', data);
      console.log('Response type:', typeof data);
      console.log('Data keys:', Object.keys(data));

      // Validate the response structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid response from analysis service');
      }

      // Map alternative field names to expected ones
      const mappedData = {
        overallScore: data.overallScore || 0,
        fluency: data.fluency || data.intonation || { score: 0, feedback: "No feedback available" },
        pronunciation: data.pronunciation || { score: 0, feedback: "No feedback available" },
        coherence: data.coherence || data.clarity || { score: 0, feedback: "No feedback available" },
        grammar: data.grammar || { score: 0, feedback: "No feedback available" },
        vocabulary: data.vocabulary || { score: 0, feedback: "No feedback available" },
        emotional_tone: data.emotional_tone || { score: 0, feedback: "No feedback available", label: "Neutral" },
        suggestions: Array.isArray(data.suggestions) ? data.suggestions : []
      };

      console.log('Mapped data:', mappedData);

      setAnalysis(mappedData);

      // Save to LocalStorage
      const historyItem = {
        id: crypto.randomUUID(),
        date: new Date().toISOString(),
        topic,
        score: data.overallScore,
        language,
        transcript
      };

      const existingHistory = JSON.parse(localStorage.getItem('speech_history') || '[]');
      localStorage.setItem('speech_history', JSON.stringify([historyItem, ...existingHistory]));

      setStep('results');
    } catch (error: unknown) {
      console.error('Analysis error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to analyze your speech. Please try again.';
      toast({
        title: 'Analysis Failed',
        description: errorMessage,
        variant: 'destructive',
      });
      setStep('recording');
    }
  };

  const ScoreBar = ({ score, label }: { score: number; label: string }) => (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold text-foreground">{score}/100</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full gradient-primary rounded-full transition-all duration-1000"
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );

  // Highlight filler words in transcript
  const renderTranscript = () => {
    const fillerWords = ['um', 'uh', 'like', 'you know', 'sort of', 'kind of'];
    const words = transcript.split(' ');
    return words.map((word, i) => {
      const cleanWord = word.toLowerCase().replace(/[.,!?]/g, '');
      const isFiller = fillerWords.includes(cleanWord);
      return (
        <span key={i} className={isFiller ? "text-red-500 font-medium bg-red-100 dark:bg-red-900/30 px-1 rounded" : ""}>
          {word}{' '}
        </span>
      );
    });
  };

  if (loading) return null;

  const userAvatar = localStorage.getItem('user_avatar');

  return (
    <div className="min-h-screen gradient-surface">
      {/* Header */}
      <header className="glass border-b border-border/50 sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-xl bg-white flex items-center justify-center">
                <img src="/logo.png" alt="Logo" className="w-full h-full object-contain transform scale-150" />
              </div>
              <span className="text-xl font-bold text-foreground">Speech Analyzer</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {userAvatar && (
              <img src={userAvatar} alt="User" className="w-8 h-8 rounded-full object-cover ring-2 ring-primary/20" />
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-12 max-w-2xl">
        {/* Topic Selection */}
        {step === 'topic' && (
          <div className="animate-slide-up space-y-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-foreground mb-3">What's your speech about?</h1>
              <p className="text-muted-foreground">Enter the topic and choose your language</p>
            </div>

            <div className="bg-card rounded-2xl p-8 shadow-card border border-border/50 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="topic">Speech Topic</Label>
                <Input
                  id="topic"
                  placeholder="e.g., Climate Change, Leadership, Technology..."
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="h-12"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const topics = [
                      "The impact of AI on society",
                      "Climate change solutions",
                      "The importance of education",
                      "Social media's effect on mental health",
                      "The future of space exploration",
                      "Benefits of reading books",
                      "Healthy lifestyle habits",
                      "The role of technology in education"
                    ];
                    const randomTopic = topics[Math.floor(Math.random() * topics.length)];
                    setTopic(randomTopic);
                  }}
                  className="mt-2"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  Surprise me
                </Button>
              </div>

              {/* Language selection removed */}

              <Button
                variant="gradient"
                size="lg"
                className="w-full"
                onClick={() => setStep('recording')}
                disabled={!topic.trim()}
              >
                Continue to Recording
              </Button>
            </div>
          </div>
        )}

        {/* Recording */}
        {step === 'recording' && (
          <div className="animate-slide-up space-y-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-foreground mb-3">Record Your Speech</h1>
              <p className="text-muted-foreground">Topic: <span className="text-foreground font-medium">{topic}</span></p>
            </div>

            <div className="bg-card rounded-2xl p-8 shadow-card border border-border/50 space-y-8">
              {/* Recording Visualization */}
              <div className="flex flex-col items-center gap-6">
                <div className={`relative w-40 h-40 rounded-full ${isListening ? 'gradient-accent' : 'bg-muted'} flex items-center justify-center transition-all duration-300`}>
                  {isListening && (
                    <>
                      <div className="absolute inset-0 rounded-full gradient-accent animate-pulse-ring" />
                      <div className="absolute inset-4 rounded-full gradient-accent animate-pulse-ring" style={{ animationDelay: '0.5s' }} />
                    </>
                  )}
                  <Mic className={`w-16 h-16 ${isListening ? 'text-accent-foreground' : 'text-muted-foreground'}`} />
                </div>

                <div className="text-center">
                  <p className="text-4xl font-bold text-foreground font-mono">{formatTime(recordingTime)}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {isListening ? 'Listening...' : isPaused ? 'Recording Paused' : transcript ? 'Recording stopped' : 'Ready to record'}
                  </p>
                </div>
              </div>

              {/* Live Transcript */}
              <div className="bg-muted/30 rounded-xl p-4 min-h-[100px] max-h-[200px] overflow-y-auto">
                <p className="text-sm text-muted-foreground mb-2 flex items-center gap-2">
                  <Globe className="w-4 h-4" />
                  Live Transcript ({language === 'en-US' ? 'English' : 'Hindi'})
                </p>
                <p className="text-foreground leading-relaxed">
                  {transcript ? renderTranscript() : <span className="text-muted-foreground italic">Start speaking to see text here...</span>}
                </p>
              </div>

              {/* Controls */}
              <div className="flex justify-center gap-4">
                <div className="flex flex-col items-center gap-4">
                  {(isListening || isPaused) && (
                    <div className="flex gap-4">
                      {isListening ? (
                        <Button
                          variant="outline"
                          size="xl"
                          className="w-16 h-16 rounded-full p-0"
                          onClick={handlePauseRecording}
                          title="Pause Recording"
                        >
                          <Pause className="w-8 h-8" />
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="xl"
                          className="w-16 h-16 rounded-full p-0"
                          onClick={handleResumeRecording}
                          title="Resume Recording"
                        >
                          <Mic className="w-8 h-8" />
                        </Button>
                      )}

                      <Button
                        variant="destructive"
                        size="xl"
                        className="w-16 h-16 rounded-full p-0"
                        onClick={handleStopRecording}
                        title="Stop Recording"
                      >
                        <Square className="w-6 h-6 fill-current" />
                      </Button>
                    </div>
                  )}



                  {!isListening && !isPaused && !transcript && (
                    <Button
                      variant="gradient"
                      size="xl"
                      className="transition-all duration-200"
                      onClick={handleStartRecording}
                    >
                      <Mic className="w-6 h-6 mr-2" />
                      Start Recording
                    </Button>
                  )}

                  {(isListening || isPaused) && <p className="text-sm text-muted-foreground">
                    {isPaused ? 'Press mic to resume' : 'Press pause to take a break'}
                  </p>}
                </div>

                {transcript && !isListening && !isPaused && (
                  <div className="flex gap-4">
                    <Button variant="outline" size="lg" onClick={() => {
                      resetTranscript();
                      setRecordingTime(0);
                    }}>
                      Record Again
                    </Button>
                    <Button variant="gradient" size="lg" onClick={analyzeSpeech}>
                      <Sparkles className="w-5 h-5 mr-2" />
                      Analyze Speech
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Analyzing */}
        {step === 'analyzing' && (
          <div className="animate-slide-up flex flex-col items-center justify-center py-20 space-y-6">
            <div className="w-24 h-24 rounded-full gradient-primary flex items-center justify-center animate-pulse">
              <Loader2 className="w-12 h-12 text-primary-foreground animate-spin" />
            </div>
            <div className="text-center">
              <h2 className="text-2xl font-bold text-foreground mb-2">Analyzing Your Speech</h2>
              <p className="text-muted-foreground">Our AI is evaluating your delivery...</p>
            </div>
          </div>
        )}

        {/* Results */}
        {step === 'results' && analysis && (
          <div className="animate-slide-up space-y-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-foreground mb-3">Analysis Complete</h1>
              <p className="text-muted-foreground">Here's how your speech performed</p>
            </div>

            {/* Overall Score */}
            <div className="bg-card rounded-2xl p-8 shadow-card border border-border/50 text-center">
              <div className="w-32 h-32 mx-auto rounded-full gradient-primary flex items-center justify-center mb-4">
                <span className="text-4xl font-bold text-primary-foreground">{analysis.overallScore}</span>
              </div>
              <h3 className="text-xl font-semibold text-foreground">Overall Score</h3>
              <p className="text-muted-foreground">out of 100</p>
            </div>

            {/* Emotional Tone */}
            {analysis.emotional_tone && (
              <div className="bg-card rounded-2xl p-6 shadow-card border border-border/50 text-center">
                <h3 className="text-lg font-semibold text-foreground mb-2">Emotional Tone</h3>
                <div className="inline-block px-4 py-2 rounded-full bg-accent/10 text-accent font-bold text-lg">
                  {analysis.emotional_tone.label || 'Neutral'}
                </div>
                <p className="text-sm text-muted-foreground mt-2">{analysis.emotional_tone.feedback || ''}</p>
              </div>
            )}

            {/* Detailed Scores */}
            <div className="bg-card rounded-2xl p-8 shadow-card border border-border/50 space-y-6">
              <h3 className="text-lg font-semibold text-foreground">Detailed Analysis</h3>

              <ScoreBar score={analysis.fluency.score} label="Fluency" />
              <p className="text-sm text-muted-foreground -mt-4 pl-2">{analysis.fluency.feedback}</p>

              <ScoreBar score={analysis.pronunciation.score} label="Pronunciation" />
              <p className="text-sm text-muted-foreground -mt-4 pl-2">{analysis.pronunciation.feedback}</p>

              <ScoreBar score={analysis.coherence.score} label="Coherence" />
              <p className="text-sm text-muted-foreground -mt-4 pl-2">{analysis.coherence.feedback}</p>

              <ScoreBar score={analysis.grammar.score} label="Grammar" />
              <p className="text-sm text-muted-foreground -mt-4 pl-2">{analysis.grammar.feedback}</p>

              <ScoreBar score={analysis.vocabulary.score} label="Vocabulary" />
              <p className="text-sm text-muted-foreground -mt-4 pl-2">{analysis.vocabulary.feedback}</p>
            </div>

            {/* Suggestions */}
            <div className="bg-card rounded-2xl p-8 shadow-card border border-border/50 space-y-4">
              <h3 className="text-lg font-semibold text-foreground">Suggestions for Improvement</h3>
              <ul className="space-y-3">
                {analysis.suggestions.map((suggestion, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-sm flex items-center justify-center flex-shrink-0 mt-0.5">
                      {index + 1}
                    </span>
                    <span className="text-muted-foreground">{suggestion}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Actions */}
            <div className="flex gap-4">
              <Button variant="outline" size="lg" className="flex-1" onClick={() => {
                setStep('topic');
                resetTranscript();
                setRecordingTime(0);
                setAnalysis(null);
                setTopic('');
              }}>
                Try Another Topic
              </Button>
              <Button variant="gradient" size="lg" className="flex-1" onClick={() => {
                setStep('recording');
                resetTranscript();
                setRecordingTime(0);
                setAnalysis(null);
              }}>
                Practice Again
              </Button>
            </div>
          </div>
        )}
        {/* Coach Dashboard */}
        {step === 'topic' && (
          <div className="mt-12 border-t border-border/50 pt-8">
            <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              Your Progress
            </h2>

            {(() => {
              const history = JSON.parse(localStorage.getItem('speech_history') || '[]');
              if (history.length === 0) {
                return (
                  <div className="text-center py-8 bg-muted/30 rounded-xl">
                    <p className="text-muted-foreground">No speeches recorded yet. Start practicing!</p>
                  </div>
                );
              }

              const scores = history.map((h: SpeechHistoryItem) => h.score).reverse();
              const average = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length);
              const best = Math.max(...scores);

              return (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-card p-4 rounded-xl border border-border/50">
                      <p className="text-sm text-muted-foreground">Average Score</p>
                      <p className="text-2xl font-bold text-foreground">{average}</p>
                    </div>
                    <div className="bg-card p-4 rounded-xl border border-border/50">
                      <p className="text-sm text-muted-foreground">Best Score</p>
                      <p className="text-2xl font-bold text-primary">{best}</p>
                    </div>
                  </div>

                  <div className="bg-card p-6 rounded-xl border border-border/50">
                    <h3 className="text-sm font-semibold mb-4">Performance Trend</h3>
                    <div className="h-40 flex items-end justify-between gap-2">
                      {scores.slice(-10).map((score: number, i: number) => (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                          <div
                            className="w-full bg-primary/20 rounded-t-md relative group-hover:bg-primary/40 transition-all"
                            style={{ height: `${score}%` }}
                          >
                            <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-popover text-popover-foreground text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                              {score}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-center text-muted-foreground mt-2">Last 10 Speeches</p>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Previous Speeches List */}
        {step === 'topic' && (
          <div className="mt-12 border-t border-border/50 pt-8">
            <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              Previous Speeches
            </h2>

            {(() => {
              const history = JSON.parse(localStorage.getItem('speech_history') || '[]');
              if (history.length === 0) {
                return (
                  <div className="text-center py-8 bg-muted/30 rounded-xl">
                    <p className="text-muted-foreground">No history available.</p>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  {history.map((item: SpeechHistoryItem) => (
                    <div key={item.id} className="bg-card p-6 rounded-xl border border-border/50 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="font-semibold text-lg text-foreground">{item.topic}</h3>
                          <p className="text-sm text-muted-foreground">{new Date(item.date).toLocaleDateString()} • {item.language === 'en-US' ? 'English' : 'Hindi'}</p>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-2xl font-bold text-primary">{item.score}</span>
                          <span className="text-xs text-muted-foreground">Score</span>
                        </div>
                      </div>

                      {item.transcript && (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm" className="w-full sm:w-auto">
                              View Transcript
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl max-h-[80vh]">
                            <DialogHeader>
                              <DialogTitle>Speech Transcript</DialogTitle>
                            </DialogHeader>
                            <div className="mt-4">
                              <div className="mb-4">
                                <p className="text-sm text-muted-foreground mb-1">Topic</p>
                                <p className="font-medium">{item.topic}</p>
                              </div>
                              <div className="mb-2">
                                <p className="text-sm text-muted-foreground mb-1">Transcript</p>
                              </div>
                              <ScrollArea className="h-[40vh] w-full rounded-md border p-4 bg-muted/30">
                                <p className="leading-relaxed whitespace-pre-wrap">{item.transcript}</p>
                              </ScrollArea>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}
      </main>
    </div>
  );
};

export default SpeechAnalyzer;
