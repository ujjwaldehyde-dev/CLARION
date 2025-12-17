import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Trophy, Mic, MessageSquare, Calendar, Star, TrendingUp, Plus } from 'lucide-react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DebateHistoryItem {
    id: string;
    date: string;
    topic: string;
    winner: string;
    score: number;
    transcript?: any[];
}

interface SpeechHistoryItem {
    id: string;
    date: string;
    topic: string;
    score: number;
    language: string;
}

const Profile = () => {
    const { user, loading } = useAuth();
    const navigate = useNavigate();

    const [debateHistory, setDebateHistory] = useState<DebateHistoryItem[]>([]);
    const [speechHistory, setSpeechHistory] = useState<SpeechHistoryItem[]>([]);

    useEffect(() => {
        if (!loading && !user) {
            navigate('/auth');
        }

        const debates = JSON.parse(localStorage.getItem('debate_history') || '[]');
        const speeches = JSON.parse(localStorage.getItem('speech_history') || '[]');

        setDebateHistory(debates);
        setSpeechHistory(speeches);
    }, [user, loading, navigate]);

    if (loading) return null;

    // Calculate Stats
    const totalDebates = debateHistory.length;
    const debateWins = debateHistory.filter(d => d.winner === 'User').length;
    const winRate = totalDebates > 0 ? Math.round((debateWins / totalDebates) * 100) : 0;
    const avgDebateScore = totalDebates > 0
        ? Math.round(debateHistory.reduce((a, b) => a + b.score, 0) / totalDebates)
        : 0;

    const totalSpeeches = speechHistory.length;
    const avgSpeechScore = totalSpeeches > 0
        ? Math.round(speechHistory.reduce((a, b) => a + b.score, 0) / totalSpeeches)
        : 0;
    const bestSpeechScore = totalSpeeches > 0
        ? Math.max(...speechHistory.map(s => s.score))
        : 0;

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
                        <span className="text-xl font-bold text-foreground">Your Profile</span>
                    </div>
                    <div className="flex items-center gap-4">
                        {/* ModeToggle removed */}
                    </div>
                </div>
            </header>

            <main className="container mx-auto px-6 py-12 max-w-4xl">
                {/* Profile Header */}
                <div className="flex items-center gap-6 mb-12 animate-slide-up">
                    <div className="relative group cursor-pointer">
                        <div className="w-24 h-24 rounded-full gradient-primary flex items-center justify-center text-4xl shadow-lg ring-4 ring-background transition-transform group-hover:scale-105">
                            {userAvatar ? (
                                <img src={userAvatar} alt="User" className="w-full h-full rounded-full object-cover" />
                            ) : (
                                <span className="text-primary-foreground">👤</span>
                            )}
                        </div>
                        <div className="absolute bottom-0 right-0 bg-primary text-primary-foreground rounded-full p-1.5 shadow-lg border-2 border-background hover:bg-primary/90 transition-colors">
                            <Plus className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">{user?.email?.split('@')[0] || 'Debater'}</h1>
                        <p className="text-muted-foreground flex items-center gap-2 mt-1">
                            <Trophy className="w-4 h-4 text-yellow-500" />
                            {winRate >= 50 ? 'Debate Champion' : 'Aspiring Orator'}
                        </p>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-12 animate-slide-up" style={{ animationDelay: '0.1s' }}>
                    <div className="bg-card p-6 rounded-2xl border border-border/50 shadow-sm">
                        <div className="flex items-center gap-3 mb-2 text-muted-foreground">
                            <Trophy className="w-5 h-5 text-yellow-500" />
                            <span className="text-sm font-medium">Win Rate</span>
                        </div>
                        <p className="text-3xl font-bold text-foreground">{winRate}%</p>
                    </div>

                    <div className="bg-card p-6 rounded-2xl border border-border/50 shadow-sm">
                        <div className="flex items-center gap-3 mb-2 text-muted-foreground">
                            <MessageSquare className="w-5 h-5 text-blue-500" />
                            <span className="text-sm font-medium">Debates</span>
                        </div>
                        <p className="text-3xl font-bold text-foreground">{totalDebates}</p>
                    </div>

                    <div className="bg-card p-6 rounded-2xl border border-border/50 shadow-sm">
                        <div className="flex items-center gap-3 mb-2 text-muted-foreground">
                            <Mic className="w-5 h-5 text-red-500" />
                            <span className="text-sm font-medium">Speeches</span>
                        </div>
                        <p className="text-3xl font-bold text-foreground">{totalSpeeches}</p>
                    </div>

                    <div className="bg-card p-6 rounded-2xl border border-border/50 shadow-sm">
                        <div className="flex items-center gap-3 mb-2 text-muted-foreground">
                            <Star className="w-5 h-5 text-purple-500" />
                            <span className="text-sm font-medium">Avg Score</span>
                        </div>
                        <p className="text-3xl font-bold text-foreground">{Math.round((avgDebateScore + avgSpeechScore) / 2)}</p>
                    </div>
                </div>

                {/* History Tabs */}
                <div className="animate-slide-up" style={{ animationDelay: '0.2s' }}>
                    <Tabs defaultValue="debates" className="w-full">
                        <TabsList className="grid w-full grid-cols-2 mb-8">
                            <TabsTrigger value="debates">Debate History</TabsTrigger>
                            <TabsTrigger value="speeches">Speech History</TabsTrigger>
                        </TabsList>

                        <TabsContent value="debates" className="space-y-4">
                            {debateHistory.length === 0 ? (
                                <div className="text-center py-12 bg-muted/30 rounded-2xl">
                                    <p className="text-muted-foreground">No debates recorded yet.</p>
                                    <Button variant="link" onClick={() => navigate('/debate')}>Start a Debate</Button>
                                </div>
                            ) : (
                                debateHistory.map((debate) => (
                                    <div key={debate.id} className="bg-card p-6 rounded-xl border border-border/50 hover:border-primary/50 transition-all group">
                                        <div className="flex justify-between items-start mb-4">
                                            <div>
                                                <h3 className="font-semibold text-lg text-foreground group-hover:text-primary transition-colors">
                                                    {debate.topic}
                                                </h3>
                                                <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                                                    <Calendar className="w-3 h-3" />
                                                    {new Date(debate.date).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <div className={`px-3 py-1 rounded-full text-xs font-bold ${debate.winner === 'User'
                                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                                : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                                }`}>
                                                {debate.winner === 'User' ? 'VICTORY' : 'DEFEAT'}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-6 text-sm">
                                            <div className="flex items-center gap-2">
                                                <TrendingUp className="w-4 h-4 text-muted-foreground" />
                                                <span className="text-muted-foreground">Score:</span>
                                                <span className="font-bold text-foreground">{debate.score}/10</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <MessageSquare className="w-4 h-4 text-muted-foreground" />
                                                <span className="text-muted-foreground">Turns:</span>
                                                <span className="font-bold text-foreground">{debate.transcript?.length || 0}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </TabsContent>

                        <TabsContent value="speeches" className="space-y-4">
                            {speechHistory.length === 0 ? (
                                <div className="text-center py-12 bg-muted/30 rounded-2xl">
                                    <p className="text-muted-foreground">No speeches recorded yet.</p>
                                    <Button variant="link" onClick={() => navigate('/speech')}>Analyze a Speech</Button>
                                </div>
                            ) : (
                                speechHistory.map((speech) => (
                                    <div key={speech.id} className="bg-card p-6 rounded-xl border border-border/50 hover:border-primary/50 transition-all group">
                                        <div className="flex justify-between items-start mb-4">
                                            <div>
                                                <h3 className="font-semibold text-lg text-foreground group-hover:text-primary transition-colors">
                                                    {speech.topic}
                                                </h3>
                                                <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                                                    <Calendar className="w-3 h-3" />
                                                    {new Date(speech.date).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <div className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
                                                {speech.language === 'hi-IN' ? 'Hindi' : 'English'}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                                <div
                                                    className="h-full gradient-primary rounded-full"
                                                    style={{ width: `${speech.score}%` }}
                                                />
                                            </div>
                                            <span className="font-bold text-foreground w-12 text-right">{speech.score}%</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </TabsContent>
                    </Tabs>
                </div>
            </main>
        </div>
    );
};

export default Profile;
