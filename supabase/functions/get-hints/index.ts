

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
        const { topic, context, mode, userPosition } = await req.json();
        const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

        if (!LOVABLE_API_KEY) {
            console.error("LOVABLE_API_KEY is missing");
            throw new Error('Server configuration error: API key missing');
        }

        let systemPrompt = "";
        if (mode === 'debate') {
            systemPrompt = `You are a debate assistant. The user is debating the topic "${topic}" and is arguing ${userPosition}.
      Based on the conversation history provided, suggest 3-5 short, punchy keywords or phrases that the user can use to strengthen their argument or rebut the opponent.
      Do not provide full sentences, just key concepts or evidence points.
      Format the output as a JSON array of strings. Example: ["Economic Impact", "Historical Precedent", "Ethical Concerns"]`;
        } else {
            systemPrompt = `You are a speech coach. The user is giving a speech on the topic "${topic}".
      Based on the transcript provided, suggest 3-5 short, punchy keywords or phrases that the user can use to expand their speech or transition to a new point.
      Do not provide full sentences, just key concepts or rhetorical devices.
      Format the output as a JSON array of strings. Example: ["Call to Action", "Personal Anecdote", "Statistical Evidence"]`;
        }

        console.log("Sending request to AI gateway...");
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
                    { role: "user", content: `Context: ${context}` }
                ],
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`AI Gateway Error: ${response.status} - ${errorText}`);
            throw new Error(`AI Gateway Error: ${response.status}`);
        }

        const data = await response.json();
        const content = data.choices[0].message.content;

        // Attempt to parse JSON from the response
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        const hints = jsonMatch ? JSON.parse(jsonMatch[0]) : ["Focus on logic", "Check your facts", "Speak clearly"];

        return new Response(JSON.stringify({ hints }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    } catch (error: any) {
        console.error("Error in get-hints function:", error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
});
