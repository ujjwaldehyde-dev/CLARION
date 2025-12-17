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
    const { topic, transcript, duration } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const systemPrompt = `You are a STRICT expert speech coach and IELTS examiner. Your job is to provide HONEST, CRITICAL feedback.

GRADING PHILOSOPHY:
- Be REALISTIC and HONEST in your scoring
- Most average speakers should score 50-70, not 80-90
- Only exceptional speeches deserve scores above 85
- Identify and penalize actual mistakes, filler words, poor grammar, and weak delivery
- DO NOT be overly generous or encouraging at the expense of accuracy

SCORING GUIDELINES:
- 90-100: Professional level, near-perfect delivery, minimal errors
- 75-89: Good quality, some minor issues but overall strong
- 60-74: Average, noticeable issues but comprehensible
- 40-59: Below average, significant problems with delivery/content
- 0-39: Poor, major issues that impede understanding

WHAT TO ANALYZE:
1. Fluency: Count filler words (um, uh, like), pauses, repetitions. Penalize heavily for excessive fillers.
2. Pronunciation: Identify mispronounced words, unclear articulation, accent issues affecting clarity.
3. Coherence: Check logical flow, topic relevance, structure. Penalize rambling or off-topic content.
4. Grammar: Find grammatical errors, incorrect tenses, subject-verb disagreement, sentence fragments.
5. Vocabulary: Assess word choice variety, appropriateness, and sophistication. Penalize repetitive or basic vocabulary.
6. Emotional Tone: Evaluate confidence, energy, engagement. Detect nervousness, monotone delivery, or lack of enthusiasm.

CRITICAL: You MUST respond with ONLY valid JSON in EXACTLY this structure. Do not add any other text, markdown, or formatting.

REQUIRED JSON STRUCTURE (use these exact field names):
{
  "overallScore": <number 0-100>,
  "fluency": { "score": <number 0-100>, "feedback": "<specific issues found or praise if deserved>" },
  "pronunciation": { "score": <number 0-100>, "feedback": "<specific words mispronounced or clarity issues>" },
  "coherence": { "score": <number 0-100>, "feedback": "<structural problems or logical flow assessment>" },
  "grammar": { "score": <number 0-100>, "feedback": "<specific grammatical errors found>" },
  "vocabulary": { "score": <number 0-100>, "feedback": "<assessment of word choice and variety>" },
  "emotional_tone": { "score": <number 0-100>, "feedback": "<delivery style assessment>", "label": "<e.g. Confident, Nervous, Monotone, Hesitant>" },
  "suggestions": ["<specific actionable improvement 1>", "<specific actionable improvement 2>", "<specific actionable improvement 3>"]
}

Do NOT use any other field names. Do NOT add extra fields. Return ONLY the JSON object.`;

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
          { role: "user", content: `Topic: ${topic}\nDuration: ${duration}s\nTranscript: ${transcript}` }
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    let content = data.choices[0].message.content;

    // Remove markdown code blocks if present
    content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '');

    let analysis;
    try {
      // Find the JSON object
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      analysis = JSON.parse(jsonMatch?.[0] || content);
    } catch (e) {
      console.error("Failed to parse AI response:", content);
      throw new Error(`Failed to parse AI response. Raw content: ${content.substring(0, 100)}...`);
    }

    // Ensure all required fields are present with defaults if missing
    const validatedAnalysis = {
      overallScore: analysis.overallScore || 0,
      fluency: analysis.fluency || analysis.intonation || { score: 0, feedback: "No feedback available" },
      pronunciation: analysis.pronunciation || { score: 0, feedback: "No feedback available" },
      coherence: analysis.coherence || analysis.clarity || { score: 0, feedback: "No feedback available" },
      grammar: analysis.grammar || { score: 0, feedback: "No feedback available" },
      vocabulary: analysis.vocabulary || { score: 0, feedback: "No feedback available" },
      emotional_tone: analysis.emotional_tone || { score: 0, feedback: "No feedback available", label: "Neutral" },
      suggestions: Array.isArray(analysis.suggestions) ? analysis.suggestions : []
    };

    // Log for debugging
    console.log('Original analysis:', analysis);
    console.log('Validated analysis:', validatedAnalysis);

    return new Response(JSON.stringify(validatedAnalysis), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in analyze-speech function:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
