import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

import { UserHistory } from '@/components/UserHistory';
import { Mic, MessageSquare, LogOut, User, Sparkles, ChevronRight, Upload, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Profile {
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
}

const Index = () => {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [customAvatar, setCustomAvatar] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('full_name, avatar_url, email')
          .eq('user_id', user.id)
          .single();
        setProfile(data);
      }
    };
    fetchProfile();

    // Load custom avatar from local storage
    const savedAvatar = localStorage.getItem('user_avatar');
    if (savedAvatar) {
      setCustomAvatar(savedAvatar);
    }
  }, [user]);

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({
          title: "File too large",
          description: "Please select an image under 5MB",
          variant: "destructive"
        });
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setCustomAvatar(base64String);
        localStorage.setItem('user_avatar', base64String);
        toast({
          title: "Avatar Updated",
          description: "Your new profile picture has been saved.",
        });
      };
      reader.readAsDataURL(file);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen gradient-surface flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <Sparkles className="w-12 h-12 text-primary animate-float" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const displayName = profile?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
  const avatarUrl = customAvatar || profile?.avatar_url || user.user_metadata?.avatar_url;

  return (
    <div className="min-h-screen gradient-surface">
      {/* Header */}
      <header className="glass border-b border-border/50 sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-xl bg-white flex items-center justify-center">
              <img src="/logo.png" alt="Logo" className="w-full h-full object-contain transform scale-110" />
            </div>
            <span className="text-xl font-bold text-foreground">CLARION</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div
                className="relative cursor-pointer group"
                onClick={handleAvatarClick}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileChange}
                />
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="w-10 h-10 rounded-full object-cover ring-2 ring-primary/20 group-hover:ring-primary transition-all" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center ring-2 ring-transparent group-hover:ring-primary transition-all">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <Upload className="w-4 h-4 text-white" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center border-2 border-background shadow-sm">
                  <Plus className="w-3 h-3 text-primary-foreground" />
                </div>
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-foreground">{displayName}</p>
                <p className="text-xs text-muted-foreground">{profile?.email || user.email}</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={signOut}>
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-12">
        {/* Welcome Section */}
        <section className="text-center mb-16 animate-slide-up">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
            Welcome back, <span className="text-gradient">{displayName.split(' ')[0]}</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Ready to sharpen your communication skills? Choose an activity below to get started.
          </p>
        </section>

        {/* Feature Cards */}
        <section className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-16">
          {/* Speech Analyzer Card */}
          <div
            onClick={() => navigate('/speech-analyzer')}
            className="group cursor-pointer"
          >
            <div className="relative overflow-hidden rounded-3xl bg-card shadow-card hover:shadow-hover transition-all duration-500 border border-border/50 p-8 h-full">
              <div className="absolute top-0 right-0 w-40 h-40 gradient-accent opacity-10 blur-3xl group-hover:opacity-20 transition-opacity" />

              <div className="relative z-10">
                <div className="w-16 h-16 rounded-2xl gradient-accent flex items-center justify-center mb-6 shadow-soft group-hover:scale-110 transition-transform duration-300">
                  <Mic className="w-8 h-8 text-accent-foreground" />
                </div>

                <h2 className="text-2xl font-bold text-foreground mb-3">Speech Analyzer</h2>
                <p className="text-muted-foreground mb-6">
                  Record your speech and get AI-powered feedback on your intonation, pace, pronunciation, and overall delivery.
                </p>

                <div className="flex items-center text-primary font-semibold group-hover:gap-3 transition-all">
                  <span>Start Practicing</span>
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          </div>

          {/* Debate Master Card */}
          <div
            onClick={() => navigate('/debate-master')}
            className="group cursor-pointer"
          >
            <div className="relative overflow-hidden rounded-3xl bg-card shadow-card hover:shadow-hover transition-all duration-500 border border-border/50 p-8 h-full">
              <div className="absolute top-0 right-0 w-40 h-40 gradient-primary opacity-10 blur-3xl group-hover:opacity-20 transition-opacity" />

              <div className="relative z-10">
                <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center mb-6 shadow-soft group-hover:scale-110 transition-transform duration-300">
                  <MessageSquare className="w-8 h-8 text-primary-foreground" />
                </div>

                <h2 className="text-2xl font-bold text-foreground mb-3">Debate Master</h2>
                <p className="text-muted-foreground mb-6">
                  Challenge an AI opponent in text or voice debates. Adjust difficulty and improve your argumentation skills.
                </p>

                <div className="flex items-center text-primary font-semibold group-hover:gap-3 transition-all">
                  <span>Start Debating</span>
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* User History */}
        <section className="max-w-4xl mx-auto animate-slide-up" style={{ animationDelay: '0.2s' }}>
          <UserHistory />
        </section>
      </main>
    </div>
  );
};

export default Index;
