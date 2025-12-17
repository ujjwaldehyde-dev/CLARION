import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Trophy, Mic, MessageSquare, Calendar } from 'lucide-react';

interface HistoryItem {
    id: string;
    type: 'speech' | 'debate';
    date: string;
    score?: number;
    topic: string;
    details?: string;
}

export function UserHistory() {
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [stats, setStats] = useState({
        totalSessions: 0,
        avgScore: 0,
        speechCount: 0,
        debateCount: 0,
    });

    useEffect(() => {
        const loadHistory = () => {
            try {
                const speechHistory = JSON.parse(localStorage.getItem('speech_history') || '[]');
                const debateHistory = JSON.parse(localStorage.getItem('debate_history') || '[]');

                const combined = [
                    ...speechHistory.map((h: any) => ({ ...h, type: 'speech' })),
                    ...debateHistory.map((h: any) => ({ ...h, type: 'debate' }))
                ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                setHistory(combined);

                const speechScores = speechHistory.filter((h: any) => h.score).map((h: any) => h.score);
                const avgScore = speechScores.length
                    ? Math.round(speechScores.reduce((a: number, b: number) => a + b, 0) / speechScores.length)
                    : 0;

                setStats({
                    totalSessions: combined.length,
                    avgScore,
                    speechCount: speechHistory.length,
                    debateCount: debateHistory.length,
                });
            } catch (error) {
                console.error('Failed to load history:', error);
            }
        };

        loadHistory();

        // Listen for storage events to update in real-time if changed in another tab
        window.addEventListener('storage', loadHistory);
        return () => window.removeEventListener('storage', loadHistory);
    }, []);

    if (history.length === 0) {
        return (
            <Card className="w-full">
                <CardHeader>
                    <CardTitle className="text-xl flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-primary" />
                        Your Activity
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground text-center py-8">
                        No activity recorded yet. Start practicing to see your progress!
                    </p>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            {/* Stats Overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                    <CardContent className="pt-6 text-center">
                        <div className="text-2xl font-bold text-primary">{stats.totalSessions}</div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Total Sessions</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="pt-6 text-center">
                        <div className="text-2xl font-bold text-accent">{stats.avgScore}</div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Avg Speech Score</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="pt-6 text-center">
                        <div className="text-2xl font-bold text-blue-500">{stats.speechCount}</div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Speeches</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="pt-6 text-center">
                        <div className="text-2xl font-bold text-purple-500">{stats.debateCount}</div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Debates</p>
                    </CardContent>
                </Card>
            </div>

            {/* History List */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-xl">Recent Activity</CardTitle>
                </CardHeader>
                <CardContent>
                    <ScrollArea className="h-[300px] pr-4">
                        <div className="space-y-4">
                            {history.map((item, index) => (
                                <div key={index} className="flex items-start gap-4 p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${item.type === 'speech' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400'
                                        }`}>
                                        {item.type === 'speech' ? <Mic className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start">
                                            <h4 className="font-semibold truncate">{item.topic}</h4>
                                            <span className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
                                                <Calendar className="w-3 h-3" />
                                                {new Date(item.date).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            {item.type === 'speech' ? `Score: ${item.score}/100` : item.details || 'Debate Session'}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </CardContent>
            </Card>
        </div>
    );
}
