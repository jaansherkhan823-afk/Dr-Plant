import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 180;

const PROMPT = `You are an expert plant pathologist. Look at the photo.
1. Identify the plant (common name, and species if you can).
2. Decide whether the visible plant tissue shows a disease, pest damage or nutrient problem.
Respond with ONLY a valid JSON object, no markdown, no text before or after. Every string value MUST be wrapped in double quotes. Use exactly this shape:
{
 "is_plant": boolean,
 "plant": string,
 "scientific_name": string,
 "healthy": boolean,
 "disease": string,
 "confidence": number,
 "severity": "none" | "mild" | "moderate" | "severe",
 "summary": string,
 "symptoms": string[],
 "causes": string,
 "treatment": string[],
 "prevention": string[]
}
Rules: if the image is not a plant, set is_plant false and explain in summary. If healthy, set healthy true, disease "None", severity "none", and give care tips in prevention. confidence is 0-100. Be honest about uncertainty. Keep answers concise.`;

// Parses JSON, and repairs the common mistake of unquoted string values.
function extractJson(text) {
  let s = text.replace(/```json|```/g, "").trim();
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a === -1 || b === -1) throw new Error("No JSON in model reply");
  s = s.slice(a, b + 1);
  try { return JSON.parse(s); } catch {}
  s = s.split("\n").map((line) => {
    const m = line.match(/^(\s*"[^"]+"\s*:\s*)(.+?)(,?)\s*$/);
    if (!m) return line;
    const [, k, v0, c] = m;
    if (/^(".*"|\[.*|\{.*|-?\d+(\.\d+)?|true|false|null)$/.test(v0)) return line;
    const v = v0.replace(/^"/, "").replace(/"$/, "").replace(/\\"/g, '"').replace(/"/g, '\\"');
    return `${k}"${v}"${c}`;
  }).join("\n");
  s = s.replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(s);
}

async function askModel(key, model, image) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:3000",
      "X-Title": "Plant Doctor",
    },
    body: JSON.stringify({
      model,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          { type: "image_url", image_url: { url: image } },
        ],
      }],
      max_tokens: Number(process.env.OPENROUTER_MAX_TOKENS) || 4096,
      temperature: 0.1,
      stream: false,
      ...(process.env.OPENROUTER_REASONING === "on" ? {} : { reasoning: { enabled: false } }),
    }),
    signal: AbortSignal.timeout(80000),
  });
  return res;
}

export async function POST(req) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "OPENROUTER_API_KEY is not set. Add it to .env.local and restart the server." }, { status: 500 });
  }

  let image;
  try {
    ({ image } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!image || !image.startsWith("data:image/")) {
    return NextResponse.json({ error: "Send an image as a base64 data URL." }, { status: 400 });
  }

  const model = process.env.OPENROUTER_MODEL || "openrouter/free";
  let lastNote = "";

  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const res = await askModel(key, model, image);

      if (!res.ok) {
        const detail = await res.text();
        console.error("[analyze] OpenRouter error", res.status, detail.slice(0, 500));
        let msg = `OpenRouter error (${res.status}).`;
        if (res.status === 401) msg = "OpenRouter rejected your API key. Check OPENROUTER_API_KEY in .env.local.";
        else if (res.status === 402) msg = "This model needs credits on your OpenRouter account. Add credits or pick a :free model.";
        else if (res.status === 404) msg = "OpenRouter could not find this model or none of its providers accept images. Check OPENROUTER_MODEL.";
        else if (res.status === 429) msg = "Rate limit reached. Wait a minute and try again, or use another model.";
        return NextResponse.json({ error: `${msg} ${detail.slice(0, 160)}` }, { status: 502 });
      }

      const data = await res.json();
      const choice = data.choices?.[0] || {};
      const msg = choice.message || {};
      console.log(`[analyze] attempt ${attempt} | model: ${data.model || model} | finish_reason: ${choice.finish_reason}`);

      for (const t of [msg.content, msg.reasoning]) {
        if (!t) continue;
        try {
          const result = extractJson(t);
          return NextResponse.json({ result });
        } catch (e) {
          console.error("[analyze] could not parse:", e.message, "\n", String(t).slice(0, 1500));
        }
      }
      lastNote = `finish_reason: ${choice.finish_reason || "unknown"}`;
    }
    return NextResponse.json({ error: `The model did not return a readable answer after 2 tries (${lastNote}). Please scan again.` }, { status: 502 });
  } catch (e) {
    console.error("analyze failed:", e);
    const timeout = e?.name === "TimeoutError" || e?.name === "AbortError";
    return NextResponse.json({ error: timeout ? "The model took too long to answer. Please scan again." : "Could not reach OpenRouter. Check your internet connection and the terminal for details." }, { status: 500 });
  }
}