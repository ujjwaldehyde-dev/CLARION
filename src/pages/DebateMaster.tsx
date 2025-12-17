import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Mic, Send, Volume2, Bot, User, RotateCcw, VolumeX, ArrowLeft, Sparkles, Play, Type, Loader2 } from 'lucide-react';

import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Gavel } from 'lucide-react';

type DebateMode = 'text' | 'voice';
type Step = 'setup' | 'coin-toss' | 'debating' | 'completed';

interface JudgeResult {
  winner: string;
  scores: {
    [key: string]: number;
  };
  feedback: string;
  key_points?: string[];
  fallacies?: string[];
  better_response?: string;
}

interface Message {
  role: 'user' | 'ai';
  content: string;
}

const DebateMaster = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>('setup');
  const [topic, setTopic] = useState('');
  const [mode, setMode] = useState<DebateMode | null>(null);
  const [difficulty, setDifficulty] = useState([5]);
  const [language, setLanguage] = useState('en-US');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [userCall, setUserCall] = useState<'heads' | 'tails' | null>(null);
  const [coinResult, setCoinResult] = useState<'heads' | 'tails' | null>(null);
  const [isFlipping, setIsFlipping] = useState(false);
  const [userGoesFirst, setUserGoesFirst] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [userPosition, setUserPosition] = useState<'for' | 'against'>('for');
  const [starter, setStarter] = useState<'user' | 'ai' | 'random'>('random');
  const [persona, setPersona] = useState('logical');
  const [isJudgeOpen, setIsJudgeOpen] = useState(false);
  const [judgeResult, setJudgeResult] = useState<JudgeResult | null>(null);
  const [isJudging, setIsJudging] = useState(false);

  const {
    isListening: isRecording,
    transcript,
    startListening,
    stopListening,
    resetTranscript,
    error: speechError
  } = useSpeechRecognition({
    language,
  });

  useEffect(() => {
    if (speechError) {
      toast({
        title: 'Speech Recognition Error',
        description: speechError,
        variant: 'destructive',
      });
    }
  }, [speechError, toast]);

  useEffect(() => {
    if (transcript) {
      setInputMessage(transcript);
    }
  }, [transcript]);

  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      // Filter for English voices or allow all if needed, but typically we want English for this app context unless language selection is re-enabled
      // Since language selection was removed, we assume English (en-US) or system default.
      // However, to give "voice packs", we should list all available voices that match the current language (en-US).
      const filteredVoices = voices.filter(v => v.lang.startsWith('en'));
      setAvailableVoices(filteredVoices);

      if (filteredVoices.length > 0 && !selectedVoice) {
        setSelectedVoice(filteredVoices[0].name);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [selectedVoice]);

  const messagesEndRef = useRef<HTMLDivElement>(null);



  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const flipCoin = () => {
    if (!userCall) {
      toast({ title: 'Make a call', description: 'Please call heads or tails before flipping.', variant: 'destructive' });
      return;
    }

    setIsFlipping(true);

    setTimeout(() => {
      const result = Math.random() < 0.5 ? 'heads' : 'tails';
      setCoinResult(result);
      const userWins = result === userCall;
      setUserGoesFirst(userWins);
      setIsFlipping(false);

      // Randomly assign positions - REMOVED to allow user choice
      // setUserPosition(Math.random() < 0.5 ? 'for' : 'against');

      setTimeout(() => {
        setStep('debating');
        saveDebateStart();
        if (!userWins) {
          // AI goes first
          getAiResponse(true);
        }
      }, 2000);
    }, 2000);
  };

  const saveDebateStart = () => {
    const historyItem = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      topic,
      details: `Debate (${language === 'en-US' ? 'English' : 'Hindi'}) - ${difficulty[0]}/10 Difficulty`,
      language
    };

    const existingHistory = JSON.parse(localStorage.getItem('debate_history') || '[]');
    localStorage.setItem('debate_history', JSON.stringify([historyItem, ...existingHistory]));
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel(); // Stop any current speech

      const speak = () => {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.lang = language;

        const voices = window.speechSynthesis.getVoices();
        const voice = voices.find(v => v.name === selectedVoice);

        if (voice) {
          utterance.voice = voice;
        }

        window.speechSynthesis.speak(utterance);
      };

      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.onvoiceschanged = speak;
      } else {
        speak();
      }
    }
  };

  const getAiResponse = async (isFirst: boolean = false) => {
    setIsAiThinking(true);

    try {
      const { data, error } = await supabase.functions.invoke('debate-response', {
        body: {
          topic,
          difficulty: difficulty[0],
          messages: messages,
          userPosition,
          isFirstMessage: isFirst,
          language,
          persona
        }
      });

      if (error) throw error;

      const aiResponse = data.response;
      setMessages(prev => [...prev, { role: 'ai', content: aiResponse }]);

      if (mode === 'voice') {
        speakText(aiResponse);
      }
    } catch (error: any) {
      console.error('Error getting AI response:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to get AI response. Please check your connection or API key.',
        variant: 'destructive',
      });
    } finally {
      setIsAiThinking(false);
    }
  };

  const endDebate = async () => {
    if (messages.length < 2) {
      toast({
        title: "Too early to end",
        description: "Please exchange at least a few messages before ending the debate.",
        variant: "destructive"
      });
      return;
    }

    setIsJudging(true);
    try {
      // Stop any ongoing speech
      stopSpeaking();

      const { data, error } = await supabase.functions.invoke('debate-judge', {
        body: {
          topic,
          messages,
          difficulty: difficulty[0],
          language,
          userPosition
        }
      });

      if (error) throw error;

      setJudgeResult(data);
      setIsJudgeOpen(true);

    } catch (error: any) {
      console.error('Error ending debate:', error);
      toast({
        title: 'Error ending debate',
        description: error.message || 'Failed to generate results. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsJudging(false);
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage = inputMessage.trim();
    setInputMessage('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);

    // Get AI response
    setTimeout(() => getAiResponse(), 500);
  };

  const restartDebate = () => {
    setStep('setup');
    setTopic('');
    setMode(null);
    setDifficulty([5]);
    setUserCall(null);
    setCoinResult(null);
    setUserGoesFirst(false);
    setMessages([]);
    setInputMessage('');
    setStarter('random');
    setJudgeResult(null);
    setIsJudgeOpen(false);
  };

  if (loading) return null;

  const userAvatar = localStorage.getItem('user_avatar');

  return (
    <div className="min-h-screen gradient-surface flex flex-col">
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
              <span className="text-xl font-bold text-foreground">Debate Master</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {step === 'debating' && (
              <>
                <Button variant="ghost" size="sm" onClick={restartDebate}>
                  <RotateCcw className="w-4 h-4 mr-2" />
                  New Debate
                </Button>
                <Button variant="ghost" size="sm" onClick={stopSpeaking}>
                  <VolumeX className="w-4 h-4 mr-2" />
                  Stop Speech
                </Button>


              </>
            )}
            {userAvatar && (
              <img src={userAvatar} alt="User" className="w-8 h-8 rounded-full object-cover ring-2 ring-primary/20" />
            )}
          </div>
        </div>
      </header >

      <main className="flex-1 container mx-auto px-6 py-8 max-w-2xl">
        {/* Setup */}
        {step === 'setup' && (
          <div className="animate-slide-up space-y-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-foreground mb-3">Set Up Your Debate</h1>
              <p className="text-muted-foreground">Configure your debate settings</p>
            </div>

            <div className="bg-card rounded-2xl p-8 shadow-card border border-border/50 space-y-8">
              {/* Topic */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="topic">Debate Topic</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const topics = [
                        { t: "AI will replace most creative jobs", d: 7 },
                        { t: "Social media does more harm than good", d: 5 },
                        { t: "Universal Basic Income is necessary", d: 8 },
                        { t: "Pineapple belongs on pizza", d: 3 },
                        { t: "Cats are better pets than dogs", d: 2 },
                        { t: "Space exploration is a waste of money", d: 6 },
                        { t: "Video games cause violence", d: 4 },
                        { t: "Free will is an illusion", d: 9 },
                        { t: "Remote work is the future", d: 5 },
                        { t: "Cryptocurrency is a scam", d: 7 }
                      ];
                      const random = topics[Math.floor(Math.random() * topics.length)];
                      setTopic(random.t);
                      setDifficulty([random.d]);
                      toast({
                        title: "Topic Generated!",
                        description: `Difficulty set to ${random.d}/10 based on topic complexity.`,
                      });
                    }}
                    className="h-8 text-xs"
                  >
                    <Sparkles className="w-3 h-3 mr-1" />
                    Surprise Me
                  </Button>
                </div>
                <Input
                  id="topic"
                  placeholder="e.g., AI will replace most jobs in 10 years"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="h-12"
                />
              </div>

              {/* Voice Selection */}
              <div className="space-y-2">
                <Label>AI Voice</Label>
                <div className="flex gap-2">
                  <Select value={selectedVoice} onValueChange={setSelectedVoice}>
                    <SelectTrigger className="h-12 flex-1">
                      <SelectValue placeholder="Select AI Voice" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableVoices.map((voice) => (
                        <SelectItem key={voice.name} value={voice.name}>
                          {voice.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12 flex-shrink-0"
                    onClick={() => speakText("Hello, I am ready to debate.")}
                    title="Preview Voice"
                  >
                    <Play className="w-5 h-5" />
                  </Button>
                </div>
              </div>

              {/* Mode Selection */}
              <div className="space-y-3">
                <Label>Debate Mode</Label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setMode('text')}
                    className={`p-6 rounded-xl border-2 transition-all ${mode === 'text'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                      }`}
                  >
                    <Type className={`w-8 h-8 mx-auto mb-3 ${mode === 'text' ? 'text-primary' : 'text-muted-foreground'}`} />
                    <p className="font-semibold text-foreground">Text Debate</p>
                    <p className="text-sm text-muted-foreground">Type your arguments</p>
                  </button>

                  <button
                    onClick={() => setMode('voice')}
                    className={`p-6 rounded-xl border-2 transition-all ${mode === 'voice'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                      }`}
                  >
                    <Mic className={`w-8 h-8 mx-auto mb-3 ${mode === 'voice' ? 'text-primary' : 'text-muted-foreground'}`} />
                    <p className="font-semibold text-foreground">Voice Debate</p>
                    <p className="text-sm text-muted-foreground">Speak your arguments</p>
                  </button>
                </div>
              </div>



              {/* Stance Selection */}
              <div className="space-y-3">
                <Label>Your Stance</Label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setUserPosition('for')}
                    className={`p-4 rounded-xl border-2 transition-all ${userPosition === 'for'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                      }`}
                  >
                    <p className="font-semibold text-foreground">For</p>
                    <p className="text-xs text-muted-foreground">Support the topic</p>
                  </button>

                  <button
                    onClick={() => setUserPosition('against')}
                    className={`p-4 rounded-xl border-2 transition-all ${userPosition === 'against'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                      }`}
                  >
                    <p className="font-semibold text-foreground">Against</p>
                    <p className="text-xs text-muted-foreground">Oppose the topic</p>
                  </button>
                </div>
              </div>

              {/* Difficulty */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <Label>Difficulty Level</Label>
                  <span className={`text-sm font-bold px-3 py-1 rounded-full ${difficulty[0] <= 3 ? 'bg-green-100 text-green-700' :
                    difficulty[0] <= 7 ? 'bg-yellow-100 text-yellow-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                    {difficulty[0]}/10
                  </span>
                </div>
                <Slider
                  value={difficulty}
                  onValueChange={setDifficulty}
                  min={1}
                  max={10}
                  step={1}
                  className="w-full"
                />
                <div className="bg-muted/50 p-4 rounded-lg text-sm">
                  <p className="font-medium mb-1">
                    {difficulty[0] <= 3 ? 'Beginner' :
                      difficulty[0] <= 7 ? 'Intermediate' :
                        'Expert'}
                  </p>
                  <p className="text-muted-foreground">
                    {difficulty[0] <= 3 ? 'Simple arguments, supportive tone, focuses on basic concepts.' :
                      difficulty[0] <= 7 ? 'Evidence-based rebuttals, logical structure, points out contradictions.' :
                        'Aggressive debating, fallacy detection, complex rhetorical traps, high-level vocabulary.'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <Label>Who Starts?</Label>
                <div className="grid grid-cols-3 gap-4">
                  <button
                    onClick={() => setStarter('user')}
                    className={`p-4 rounded-xl border-2 transition-all ${starter === 'user'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                      }`}
                  >
                    <User className={`w-6 h-6 mx-auto mb-2 ${starter === 'user' ? 'text-primary' : 'text-muted-foreground'}`} />
                    <p className="font-semibold text-sm text-foreground">Me</p>
                  </button>

                  <button
                    onClick={() => setStarter('ai')}
                    className={`p-4 rounded-xl border-2 transition-all ${starter === 'ai'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                      }`}
                  >
                    <Bot className={`w-6 h-6 mx-auto mb-2 ${starter === 'ai' ? 'text-primary' : 'text-muted-foreground'}`} />
                    <p className="font-semibold text-sm text-foreground">AI</p>
                  </button>

                  <button
                    onClick={() => setStarter('random')}
                    className={`p-4 rounded-xl border-2 transition-all ${starter === 'random'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                      }`}
                  >
                    <div className="w-6 h-6 mx-auto mb-2 flex items-center justify-center text-lg">🪙</div>
                    <p className="font-semibold text-sm text-foreground">Coin Toss</p>
                  </button>
                </div>
              </div>

              <Button
                variant="gradient"
                size="lg"
                className="w-full"
                onClick={() => {
                  if (starter === 'random') {
                    setStep('coin-toss');
                  } else {
                    const userStarts = starter === 'user';
                    setUserGoesFirst(userStarts);
                    // setUserPosition(Math.random() < 0.5 ? 'for' : 'against'); // Removed randomization
                    setStep('debating');
                    saveDebateStart();
                    if (!userStarts) {
                      getAiResponse(true);
                    }
                  }
                }}
                disabled={!topic.trim() || !mode}
              >
                {starter === 'random' ? 'Proceed to Coin Toss' : 'Start Debate'}
              </Button>
            </div>
          </div>
        )
        }

        {/* Coin Toss */}
        {
          step === 'coin-toss' && (
            <div className="animate-slide-up space-y-8">
              <div className="text-center">
                <h1 className="text-3xl font-bold text-foreground mb-3">Coin Toss</h1>
                <p className="text-muted-foreground">Call it to decide who goes first</p>
              </div>

              <div className="bg-card rounded-2xl p-8 shadow-card border border-border/50 space-y-8">
                {/* Coin */}
                <div className="flex justify-center">
                  <div
                    className={`w-32 h-32 rounded-full gradient-accent flex items-center justify-center text-4xl font-bold text-accent-foreground shadow-lg ${isFlipping ? 'animate-coin-flip' : ''
                      }`}
                    style={{ perspective: '1000px' }}
                  >
                    {coinResult ? (coinResult === 'heads' ? '👑' : '🦅') : '🪙'}
                  </div>
                </div>

                {coinResult && !isFlipping && (
                  <div className="text-center animate-fade-in">
                    <p className="text-xl font-semibold text-foreground mb-2">
                      It's {coinResult}!
                    </p>
                    <p className={`text-lg ${userGoesFirst ? 'text-green-600' : 'text-accent'}`}>
                      {userGoesFirst ? 'You go first!' : 'AI goes first!'}
                    </p>
                  </div>
                )}

                {!coinResult && !isFlipping && (
                  <>
                    {/* Call Selection */}
                    {/* Personality Mode */}
                    <div className="space-y-3">
                      <Label>Debate Persona</Label>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { id: 'socratic', name: 'Socratic', icon: '🤔', desc: 'Asks probing questions' },
                          { id: 'aggressive', name: 'Aggressive', icon: '😤', desc: 'Relentless opponent' },
                          { id: 'logical', name: 'Calm Analyst', icon: '🧠', desc: 'Pure logic & facts' },
                          { id: 'politician', name: 'Politician', icon: '🤝', desc: 'Appeals to emotion' },
                          { id: 'comedian', name: 'Comedian', icon: '😂', desc: 'Witty & satirical' },
                        ].map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setPersona(p.id)}
                            className={`p-3 rounded-xl border-2 text-left transition-all ${persona === p.id
                              ? 'border-primary bg-primary/5'
                              : 'border-border hover:border-primary/50'
                              }`}
                          >
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xl">{p.icon}</span>
                              <span className="font-semibold text-sm">{p.name}</span>
                            </div>
                            <p className="text-xs text-muted-foreground">{p.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <Label className="text-center block">Make Your Call</Label>
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          onClick={() => setUserCall('heads')}
                          className={`p-4 rounded-xl border-2 transition-all ${userCall === 'heads'
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:border-primary/50'
                            }`}
                        >
                          <span className="text-3xl block mb-2">👑</span>
                          <p className="font-semibold text-foreground">Heads</p>
                        </button>

                        <button
                          onClick={() => setUserCall('tails')}
                          className={`p-4 rounded-xl border-2 transition-all ${userCall === 'tails'
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:border-primary/50'
                            }`}
                        >
                          <span className="text-3xl block mb-2">🦅</span>
                          <p className="font-semibold text-foreground">Tails</p>
                        </button>
                      </div>
                    </div>

                    <Button
                      variant="gradient"
                      size="lg"
                      className="w-full"
                      onClick={flipCoin}
                      disabled={!userCall}
                    >
                      Flip the Coin
                    </Button>
                  </>
                )}
              </div>
            </div>
          )
        }

        {/* Debating */}
        {
          step === 'debating' && (
            <div className="flex flex-col h-[calc(100vh-180px)] animate-fade-in">
              {/* Topic Banner */}
              <div className="glass rounded-xl p-4 mb-4">
                <p className="text-sm text-muted-foreground">Topic</p>
                <p className="font-semibold text-foreground">{topic}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  You are arguing <span className="text-primary font-medium">{userPosition === 'for' ? 'FOR' : 'AGAINST'}</span> •
                  Difficulty: <span className="text-primary font-medium">{difficulty[0]}/10</span>
                </p>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {message.role === 'ai' && (
                      <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center flex-shrink-0">
                        <Bot className="w-4 h-4 text-primary-foreground" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 ${message.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-md'
                        : 'bg-card border border-border text-foreground rounded-bl-md'
                        }`}
                    >
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                      {message.role === 'ai' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 mt-2 ml-auto block opacity-50 hover:opacity-100"
                          onClick={() => speakText(message.content)}
                        >
                          <Volume2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    {message.role === 'user' && (
                      <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4 text-accent-foreground" />
                      </div>
                    )}
                  </div>
                ))}

                {isAiThinking && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center">
                      <Bot className="w-4 h-4 text-primary-foreground" />
                    </div>
                    <div className="bg-card border border-border rounded-2xl rounded-bl-md px-4 py-3">
                      <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                    </div>
                  </div>
                )}


                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              {mode === 'text' && (
                <div className="flex gap-3">
                  <Input
                    placeholder="Type your argument..."
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                    className="flex-1 h-12"
                    disabled={isAiThinking || !!judgeResult}
                  />

                  <Button
                    variant="gradient"
                    size="icon"
                    className="h-12 w-12"
                    onClick={sendMessage}
                    disabled={!inputMessage.trim() || isAiThinking || !!judgeResult}
                  >
                    <Send className="w-5 h-5" />
                  </Button>
                </div>
              )}

              {mode === 'voice' && (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-full">
                    <Input
                      placeholder={isRecording ? "Listening..." : "Type your argument..."}
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      className="mb-4"

                      readOnly={isRecording || !!judgeResult}
                    />
                  </div>

                  <div className="flex gap-4 items-center">
                    <Button
                      variant={isRecording ? "destructive" : "gradient"}
                      size="xl"
                      className={`transition-all duration-200 ${isRecording ? 'scale-110' : ''}`}
                      onClick={() => {
                        if (isRecording) {
                          stopListening();
                        } else {
                          resetTranscript();
                          startListening();
                        }
                      }}
                      disabled={!!judgeResult}
                    >
                      <Mic className={`w-6 h-6 mr-2 ${isRecording ? 'animate-pulse' : ''}`} />
                      {isRecording ? 'Stop Speaking' : 'Click to Start Speaking'}
                    </Button>

                    <Button
                      variant="outline"
                      size="icon"
                      className="h-14 w-14 rounded-full"
                      onClick={sendMessage}
                      disabled={!inputMessage.trim() || isAiThinking || isRecording || !!judgeResult}
                    >
                      <Send className="w-6 h-6" />
                    </Button>

                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isRecording ? 'Click to stop speaking' : 'Click to start speaking, then press send'}
                  </p>
                </div>
              )}
            </div>
          )
        }
        {
          judgeResult && (
            <Dialog open={isJudgeOpen} onOpenChange={setIsJudgeOpen}>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Debate Analysis</DialogTitle>
                  <DialogDescription>
                    Here is the detailed breakdown of your debate performance.
                  </DialogDescription>
                </DialogHeader>

                <Tabs defaultValue="overview" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="analysis">Deep Analysis</TabsTrigger>
                    <TabsTrigger value="timeline">Timeline</TabsTrigger>
                  </TabsList>

                  <TabsContent value="overview" className="space-y-6 py-4">
                    <div className="flex items-center justify-between bg-muted/50 p-4 rounded-xl">
                      <div>
                        <p className="text-sm text-muted-foreground">Winner</p>
                        <p className={`text-2xl font-bold ${judgeResult.winner === 'User' ? 'text-green-600' : 'text-primary'}`}>
                          {judgeResult.winner}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Overall Score</p>
                        <p className="text-2xl font-bold">
                          {Math.round(Object.values(judgeResult.scores).reduce((a: number, b: number) => a + b, 0) / 5)}/10
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {Object.entries(judgeResult.scores).map(([key, score]) => (
                        <div key={key} className="bg-card border p-3 rounded-lg">
                          <div className="flex justify-between mb-2">
                            <span className="capitalize text-sm font-medium">
                              {key.replace('_', ' ')}
                            </span>
                            <span className="font-bold">{score}/10</span>
                          </div>
                          <div className="h-2 bg-secondary rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary transition-all"
                              style={{ width: `${score * 10}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-muted/30 p-4 rounded-xl">
                      <h4 className="font-semibold mb-2">Judge's Feedback</h4>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {judgeResult.feedback}
                      </p>
                    </div>
                  </TabsContent>

                  <TabsContent value="analysis" className="space-y-6 py-4">
                    {judgeResult.key_points && (
                      <div className="space-y-4">
                        <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-xl border border-green-100 dark:border-green-900/50">
                          <h4 className="font-semibold text-green-800 dark:text-green-300 mb-2">Your Strongest Points</h4>
                          <ul className="list-disc list-inside space-y-1 text-sm text-green-700 dark:text-green-400">
                            {judgeResult.key_points.map((point: string, i: number) => (
                              <li key={i}>{point}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl border border-red-100 dark:border-red-900/50">
                          <h4 className="font-semibold text-red-800 dark:text-red-300 mb-2">Logical Fallacies Detected</h4>
                          {judgeResult.fallacies && judgeResult.fallacies.length > 0 ? (
                            <ul className="list-disc list-inside space-y-1 text-sm text-red-700 dark:text-red-400">
                              {judgeResult.fallacies.map((fallacy: string, i: number) => (
                                <li key={i}>{fallacy}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-green-600 dark:text-green-400">No major fallacies detected. Great job!</p>
                          )}
                        </div>

                        <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-100 dark:border-blue-900/50">
                          <h4 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">AI Coach's Advice</h4>
                          <p className="text-sm text-blue-700 dark:text-blue-400 italic">
                            "{judgeResult.better_response}"
                          </p>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="timeline" className="py-4">
                    <div className="relative border-l-2 border-muted ml-4 space-y-8 py-2">
                      {messages.map((msg, i) => (
                        <div key={i} className="relative pl-6">
                          <div className={`absolute -left-[9px] top-0 w-4 h-4 rounded-full border-2 ${msg.role === 'user' ? 'bg-primary border-primary' : 'bg-background border-muted-foreground'
                            }`} />
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-bold uppercase text-muted-foreground">
                              {msg.role === 'user' ? 'You' : 'AI Opponent'}
                            </span>
                            <div className={`p-3 rounded-lg text-sm ${msg.role === 'user' ? 'bg-primary/10' : 'bg-muted/50'
                              }`}>
                              {msg.content}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </TabsContent>
                </Tabs>
              </DialogContent>
            </Dialog>
          )
        }
      </main >
    </div >
  );
};

export default DebateMaster;
