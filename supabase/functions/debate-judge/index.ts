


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
        const { topic, messages, userPosition } = await req.json();
        const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

        if (!LOVABLE_API_KEY) {
            throw new Error('LOVABLE_API_KEY is not configured');
        }

        const systemPrompt = `You are an expert debate judge. Analyze the following debate on the topic "${topic}". The user is arguing ${userPosition}.
    Evaluate the user's performance based on:
    1. Logic (0-10)
    2. Consistency (0-10)
    3. Persuasiveness (0-10)
    4. Evidence (0-10)
    5. Rhetorical Strength (0-10)

    Provide a JSON response with the scores, a brief feedback summary, and structured analysis.
    Format:
    {
      "scores": {
        "logic": number,
        "consistency": number,
        "persuasiveness": number,
        "evidence": number,
        "rhetorical_strength": number
      },
      "feedback": "string",
      "winner": "User" | "AI",
      "key_points": ["point 1", "point 2"],
      "ai_rebuttals": ["rebuttal 1", "rebuttal 2"],
      "fallacies": ["fallacy 1 (context)", "fallacy 2 (context)"],
      "better_response": "What the user should have said instead..."
    }`;

        const conversationText = messages.map((m: { role: string; content: string }) => `${m.role}: ${m.content}`).join('\n');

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
                    { role: "user", content: conversationText }
                ],
            }),
        });

        if (!response.ok) {
            throw new Error(`AI gateway error: ${response.status}`);
        }

        const data = await response.json();
        const content = data.choices[0].message.content;

        // Attempt to parse JSON from the response (it might be wrapped in markdown code blocks)
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { error: "Failed to parse judge response" };

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    } catch (error: any) {
        console.error('Error in debate-judge function:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
});
