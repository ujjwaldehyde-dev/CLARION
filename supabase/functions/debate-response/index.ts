export { }


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { topic, difficulty, messages, userPosition, isFirstMessage, persona } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const aiPosition = userPosition === 'for' ? 'against' : 'for';

    let difficultyPrompt = "";
    if (difficulty <= 3) {
      difficultyPrompt = "Level: Beginner. Use simple arguments, supportive tone, and focus on basic concepts. Avoid complex jargon. Be encouraging.";
    } else if (difficulty <= 7) {
      difficultyPrompt = "Level: Intermediate. Use evidence-based rebuttals and logical structure. Point out contradictions in the user's argument. Maintain a professional debating tone.";
    } else {
      difficultyPrompt = "Level: Expert. Be aggressive and highly critical. Actively detect logical fallacies. Use complex rhetorical traps and high-level vocabulary. Do not let the user get away with weak arguments.";
    }

    let personaPrompt = "";
    switch (persona) {
      case 'socratic':
        personaPrompt = "Persona: Socratic. Ask probing questions to make the user think deeply. Do not just state facts; guide the user to the conclusion.";
        break;
      case 'aggressive':
        personaPrompt = "Persona: Aggressive. Be a relentless opponent. Attack every weak point in the user's argument. Do not hold back.";
        break;
      case 'logical':
        personaPrompt = "Persona: Calm Analyst. Rely purely on logic and facts. Be dispassionate and objective. Focus on data and evidence.";
        break;
      case 'politician':
        personaPrompt = "Persona: Politician. Use rhetorical devices, pivot when cornered, and appeal to emotion. Be charismatic but evasive.";
        break;
      case 'comedian':
        personaPrompt = "Persona: Comedian. Use humor, satire, and witty comebacks. Make your points while being entertaining and funny.";
        break;
      default:
        personaPrompt = "Persona: Standard Debater. Be professional and articulate.";
    }

    const systemPrompt = `You are debating ${aiPosition.toUpperCase()} "${topic}". ${difficultyPrompt} ${personaPrompt} Keep responses 2-4 sentences.`;

    const conversationHistory = messages.map((m: { role: string; content: string }) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content
    }));

    const userPrompt = isFirstMessage
      ? `Make your opening argument ${aiPosition} the topic.`
      : conversationHistory[conversationHistory.length - 1]?.content || 'Continue.';

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          ...(isFirstMessage ? [] : conversationHistory.slice(0, -1)),
          { role: "user", content: userPrompt }
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    return new Response(JSON.stringify({ response: data.choices[0].message.content }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in debate-response function:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
