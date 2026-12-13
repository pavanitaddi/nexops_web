const MODES = [
  "Answer this DevOps question",
  "Explain this error: meaning, causes, fix steps, prevention",
  "Give the command for this task with syntax, explanation and example output labelled as an example",
  "Review this Dockerfile for security, size and mistakes, then give an improved one",
];

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY is not set in Vercel." });
  const { q, mode, telugu } = req.body || {};
  if (typeof q !== "string" || !q.trim() || q.length > 6000 || !MODES[mode])
    return res.status(400).json({ error: "Enter up to 6000 characters." });

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const system = `You are a DevOps tutor for beginners. ${MODES[mode]}. Reply in ${
    telugu ? "simple Telugu, keeping commands in English" : "simple English"
  }, plain text without Markdown, short steps. Warn clearly before any risky command.`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: q }] }],
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      console.error(r.status, data.error?.message);
      return res.status(502).json({ error: r.status === 429 ? "Free limit reached. Try again later." : `AI request failed (${r.status}).` });
    }
    const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("");
    if (!text) return res.status(502).json({ error: "The AI returned no answer. Try rewording." });
    res.status(200).json({ text });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: "Could not reach the AI service." });
  }
};
