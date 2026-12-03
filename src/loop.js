import { buildSystemPrompt } from "./prompt.js";
import { toolDefinitions, executeTool } from "./tools.js";

// OpenCode Go's OpenAI-compatible endpoint, and a model with a generous allowance.
const LLM_BASE_URL = "https://opencode.ai/inference/go/openai/v1";
const LLM_MODEL = "deepseek-v4.1-flash";

const LLM_TIMEOUT_MS = 20_000;
const MAX_ROUNDS = 8;
const MAX_HISTORY_MESSAGES = 20;

const TOOL_LABELS = {
  find_lunch_places: "Searching nearby places",
  get_rain_forecast: "Checking the rain",
  get_bus_arrivals: "Checking bus arrivals",
};

const FALLBACK_REPLY = "Just go Berseh Food Centre lah.";

/**
 * Run the agentic loop for one user turn.
 * Returns { reply, trace, places }: trace lists the tool calls made (for the
 * UI's activity trace), places are the structured results of any place search.
 *
 * history is the prior conversation as OpenAI-style {role, content} messages.
 */
export async function runLoop(history, message, env) {
  // If the Places key is missing, Uncle cannot search, so give a safe answer.
  if (!env.GOOGLE_PLACES_API_KEY) {
    return { reply: FALLBACK_REPLY, trace: [], places: [] };
  }
  if (LLM_BASE_URL === "TODO" || LLM_MODEL === "TODO") {
    throw new Error("LLM_BASE_URL / LLM_MODEL are not set - see README step 4");
  }

  const messages = [
    { role: "system", content: buildSystemPrompt() },
    ...history.slice(-MAX_HISTORY_MESSAGES),
    { role: "user", content: message },
  ];

  // One session id per turn, shared by every model call in this loop run,
  // so the OpenCode Go endpoint can route and cache consistently.
  const sessionId = crypto.randomUUID();

  const trace = [];
  const places = [];
  let round = 0;
  while (round < MAX_ROUNDS) {
    const assistant = await callModel(messages, env, sessionId);
    messages.push(assistant);

    const toolCalls = assistant.tool_calls ?? [];
    if (toolCalls.length === 0) {
      return { reply: assistant.content ?? "", trace, places };
    }

    for (const call of toolCalls) {
      const args = parseArgs(call.function.arguments);
      console.log(`round ${round}: ${call.function.name}`, args);
      const result = await executeTool(call.function.name, args, env);
      const parsed = safeParse(result);
      const failed = Boolean(parsed?.error);
      trace.push({
        tool: call.function.name,
        label: TOOL_LABELS[call.function.name] ?? call.function.name,
        status: failed ? "error" : "ok",
        detail: failed ? parsed.error : describe(call.function.name, args, parsed),
      });
      if (call.function.name === "find_lunch_places" && parsed?.places) {
        places.push(...parsed.places);
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: result,
      });
    }
    round++;
  }

  return {
    reply: "Uncle tried too many times already. Ask something simpler.",
    trace,
    places,
  };
}

async function callModel(messages, env, sessionId) {
  const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.OPENCODE_API_KEY}`,
      "x-opencode-session": sessionId,
    },
    body: JSON.stringify({
      model: LLM_MODEL,
      messages,
      tools: toolDefinitions,
    }),
    signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`LLM returned ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  return data.choices[0].message;
}

function parseArgs(raw) {
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function describe(tool, args, parsed) {
  if (tool === "find_lunch_places") {
    const n = parsed?.places?.length ?? 0;
    return `"${args.query ?? ""}": ${n} ${n === 1 ? "place" : "places"} found`;
  }
  if (tool === "get_rain_forecast") return parsed?.forecast ?? "";
  if (tool === "get_bus_arrivals") return `Stop ${args.stop_code ?? ""}`;
  return "";
}
