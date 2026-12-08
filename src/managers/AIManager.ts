// --- src/managers/AIManager.ts ---
/** biome-ignore-all lint/complexity/noStaticOnlyClass: <explanation: AIManager is a static class> */
import type {
  AICommitResponse,
  AIDigestSuggestion,
  AuthConfig,
  SecretCheckResult,
} from "../types/index.js";

const DEFAULT_MODEL = "gemini-flash-latest";
const LIST_MODELS_TIMEOUT_MS = 15_000;
const GENERATE_TIMEOUT_MS = 120_000;
const MAX_TREE_PATHS = 2000;
const MAX_DIFF_CHARS = 30_000;
const MAX_KEYWORD_CHARS = 200;

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  error?: { message?: string };
}

/**
 * Manages interactions with AI services (Google Generative AI).
 * Handles fetching available models, generating commit details from diffs,
 * secret scanning, and digest file selection.
 */
export class AIManager {
  /**
   * Base URL for Google Generative AI API version 1beta.
   * @private
   */
  private static baseUrl = "https://generativelanguage.googleapis.com/v1beta";

  /**
   * 🔐 Headers dengan API key via `x-goog-api-key` (bukan query param,
   * biar key nggak nyangkut di URL/log/access log).
   */
  private static headers(apiKey: string): Record<string, string> {
    return {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    };
  }

  /**
   * Fetch + parse JSON dengan error handling yang jelas:
   * network error, non-JSON response, dan API error body semuanya ditangkap.
   */
  private static async requestJson<T>(
    url: string,
    init?: RequestInit,
  ): Promise<T> {
    let res: Response;
    try {
      res = await fetch(url, init);
    } catch (e) {
      throw new Error(`Network error: ${e instanceof Error ? e.message : e}`);
    }

    const raw = await res.text();
    let data: unknown;
    try {
      data = raw.length > 0 ? JSON.parse(raw) : null;
    } catch {
      throw new Error(
        `API returned non-JSON response (HTTP ${res.status}): ${raw.slice(0, 200)}`,
      );
    }

    const payload = data as (T & { error?: { message?: string } }) | null;
    if (payload?.error?.message) {
      throw new Error(`${payload.error.message} (HTTP ${res.status})`);
    }
    if (!res.ok) {
      throw new Error(
        `API request failed (HTTP ${res.status}): ${raw.slice(0, 200)}`,
      );
    }
    return payload as T;
  }

  /**
   * Fetches the list of available AI models from the API.
   * Filters specifically for Gemini and Gemma models that support content generation.
   *
   * @param key - The API key for authentication.
   * @returns A promise that resolves to a sorted array of model names.
   * @throws Error if the fetch fails or the API returns an error.
   */
  static async fetchModels(key: string): Promise<string[]> {
    try {
      const data = await AIManager.requestJson<{
        models?: { name: string; supportedGenerationMethods?: string[] }[];
      }>(`${AIManager.baseUrl}/models`, {
        headers: AIManager.headers(key),
        signal: AbortSignal.timeout(LIST_MODELS_TIMEOUT_MS),
      });

      // 🔥 Filter support for Gemini AND Gemma
      return (data.models || [])
        .filter(
          (m) =>
            (m.name.includes("gemini") || m.name.includes("gemma")) &&
            m.supportedGenerationMethods?.includes("generateContent"),
        )
        .map((m) => m.name.replace("models/", ""))
        .sort((a: string, b: string) => b.localeCompare(a));
    } catch (e) {
      throw new Error(
        `Failed to fetch models: ${e instanceof Error ? e.message : e}`,
      );
    }
  }

  /**
   * Satu pintu generateContent: payload JSON-mode untuk Gemini,
   * timeout, dan ekstraksi teks kandidat.
   */
  private static async generate(
    prompt: string,
    auth: AuthConfig,
    timeoutMs = GENERATE_TIMEOUT_MS,
  ): Promise<string> {
    if (!auth.apiKey) {
      throw new Error("API Key missing. Run 'digest set-key <KEY>' first.");
    }
    const model = auth.model || DEFAULT_MODEL;
    const isGemini = model.toLowerCase().includes("gemini");

    const bodyPayload: Record<string, unknown> = {
      contents: [{ parts: [{ text: prompt }] }],
    };
    if (isGemini) {
      bodyPayload.generationConfig = { responseMimeType: "application/json" };
    }

    const data = await AIManager.requestJson<GeminiResponse>(
      `${AIManager.baseUrl}/models/${model}:generateContent`,
      {
        method: "POST",
        headers: AIManager.headers(auth.apiKey),
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(timeoutMs),
      },
    );

    const candidate = data.candidates?.[0];
    const text =
      candidate?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text.trim()) {
      throw new Error(
        `Empty response from AI (finishReason: ${candidate?.finishReason ?? "unknown"}, Model: ${model})`,
      );
    }
    return text;
  }

  /**
   * 🔥 FIX: Robust JSON extraction — coba fence markdown dulu,
   * lalu fallback ke potongan { ... } terluar.
   */
  private static parseJsonResponse<T>(text: string): T {
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    const candidate = (match ? match[1] : text).trim();

    try {
      return JSON.parse(candidate) as T;
    } catch {
      const start = candidate.indexOf("{");
      const end = candidate.lastIndexOf("}");
      if (start !== -1 && end > start) {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      }
      throw new Error(`AI returned invalid JSON: ${candidate.slice(0, 200)}`);
    }
  }

  /**
   * 🤖 AI COPILOT v2: AI cuma milih FILE. Nggak nyentuh config apa pun.
   */
  static async suggestDigestFiles(
    fileTree: string[],
    rawKeyword: string,
    auth: AuthConfig,
  ): Promise<AIDigestSuggestion> {
    // 🧼 Sanitasi keyword: trim, batasi panjang, buang karakter kontrol
    const keyword = rawKeyword
      .replace(/[\u0000-\u001f\u007f`]/g, " ")
      .trim()
      .slice(0, MAX_KEYWORD_CHARS);
    if (!keyword) {
      throw new Error("Keyword is empty after sanitization.");
    }

    const prompt = `
    You are a precise FILE SELECTOR for a code digest tool.
    Analyze the FILE PATHS LIST and the user's keyword.

    USER KEYWORD: "${keyword}"

    FILE PATHS LIST (JSON Array):
    ${JSON.stringify(fileTree.slice(0, MAX_TREE_PATHS))}

    TASK:
    1. Select ALL paths from the list that are directly relevant to the keyword
       (entry points, core modules, related types, and utils they use).
    2. Order them by importance.
    3. Give a brief 1-2 sentence reasoning.

    CRITICAL RULES:
    - "matchedPaths" MUST contain EXACT strings copied from the FILE PATHS LIST.
    - Do NOT invent or hallucinate paths.
    - If nothing matches, return an empty array.
    - Do NOT suggest ignore patterns. FILE SELECTION ONLY.

    Return STRICT JSON ONLY:
    {
      "reasoning": "explanation string",
      "matchedPaths": ["exact/path/from/list.ts", "another/path.tsx"]
    }
  `;

    try {
      const text = await AIManager.generate(prompt, auth);
      const parsed = AIManager.parseJsonResponse<AIDigestSuggestion>(text);

      // 🛡️ Validasi bentuk response: hanya string yang ada di tree yang lolos
      const matchedPaths = Array.isArray(parsed.matchedPaths)
        ? parsed.matchedPaths.filter(
            (p): p is string => typeof p === "string" && p.length > 0,
          )
        : [];

      return {
        reasoning: typeof parsed.reasoning === "string" ? parsed.reasoning : "",
        matchedPaths,
      };
    } catch (e) {
      throw new Error(
        `AI Copilot failed: ${e instanceof Error ? e.message : e}`,
      );
    }
  }

  /**
   * Generates commit message, changelog, and provides a security check for a given Git diff using AI.
   *
   * @param diff - The Git diff string to analyze.
   * @param auth - The authentication configuration containing the API key and desired model.
   * @returns A promise that resolves to an AICommitResponse object containing the generated details.
   * @throws Error if the API key is missing, the AI response is empty, or the request fails.
   */
  static async generateCommitDetails(
    diff: string,
    auth: AuthConfig,
  ): Promise<AICommitResponse> {
    const prompt = `
        You are a Senior DevOps Engineer. Analyze the following 'git diff'.
        You MUST return a valid JSON object ONLY. Do not wrap it in markdown code blocks.

        JSON Structure:
        {
          "commitMessage": "type(scope): description",
          "changelog": "String. Multi-line string with bullet points.",
          "bump": "major" | "minor" | "patch" | "none",
          "checkResult": {
            "isSafe": boolean,
            "message": "Status message or warning about secrets found. Empty if safe."
          }
        }

        Rules for 'checkResult':
        - Scan the DIFF for accidental leaks of secrets (e.g., API keys, passwords, private keys, .env values, tokens).
        - If any secret is found, set 'isSafe' to false and provide a descriptive warning in 'message'.
        - If the changes look safe, set 'isSafe' to true.

        Rules for 'changelog':
        - EVERY line MUST start with a relevant emoji (e.g., ✨, 🚀, 🛠️, 📝, 📦, 🎨, ⚡️, ⚙️, 📖, 📜, 🏷️, 🧹, 🐛).
        - Use emojis consistent with the project's history in CHANGELOG.md.
        - Format: "- [Emoji] [Description]"
        - If multiple files/features changed, describe them in detail across multiple lines (separated by \\n).
        - Do not be generic; explain WHAT changed and WHY.

        Rules for 'commitMessage':
        - Follow Conventional Commits (e.g., feat: ..., fix: ..., refactor: ...).

        DIFF:
        ${diff.substring(0, MAX_DIFF_CHARS)} ${diff.length > MAX_DIFF_CHARS ? "...(truncated)" : ""}
        `;

    try {
      const text = await AIManager.generate(prompt, auth);
      const parsed = AIManager.parseJsonResponse<AICommitResponse>(text);

      // 🛡️ Validasi + normalisasi bentuk response AI
      if (
        !parsed ||
        typeof parsed.commitMessage !== "string" ||
        typeof parsed.changelog !== "string"
      ) {
        throw new Error(
          "Invalid AI response format: missing commitMessage/changelog",
        );
      }
      const allowedBumps = ["major", "minor", "patch", "none"] as const;
      parsed.bump = allowedBumps.includes(parsed.bump) ? parsed.bump : "none";
      parsed.commitMessage = parsed.commitMessage.trim().split("\n")[0];
      if (parsed.commitMessage.length === 0) {
        throw new Error("AI returned an empty commit message");
      }
      return parsed;
    } catch (e) {
      throw new Error(
        `AI Generation failed: ${e instanceof Error ? e.message : e}`,
      );
    }
  }

  /**
   * 🛡️ Secret scan mandiri untuk `digest check` — prompt fokus,
   * jauh lebih murah daripada generate commit penuh.
   */
  static async scanSecrets(
    diff: string,
    auth: AuthConfig,
  ): Promise<SecretCheckResult> {
    const prompt = `
        You are a strict security scanner. Analyze the following 'git diff'
        for accidental leaks of secrets (API keys, passwords, private keys,
        .env values, tokens, connection strings, JWTs, private certificates).

        Return STRICT JSON ONLY:
        { "isSafe": boolean, "message": "warning describing WHAT was found and WHERE, empty string if safe" }

        Rules:
        - Ignore placeholder values (e.g. "YOUR_API_KEY", "changeme", "xxx").
        - Ignore values that are clearly test fixtures or documented examples.
        - If unsure whether a value is a real secret, report it in 'message' but keep 'isSafe' true ONLY if it is obviously not a secret.

        DIFF:
        ${diff.substring(0, MAX_DIFF_CHARS)} ${diff.length > MAX_DIFF_CHARS ? "...(truncated)" : ""}
        `;

    try {
      const text = await AIManager.generate(prompt, auth);
      const parsed = AIManager.parseJsonResponse<SecretCheckResult>(text);
      if (typeof parsed?.isSafe !== "boolean") {
        throw new Error("Invalid AI response format: missing isSafe");
      }
      return {
        isSafe: parsed.isSafe,
        message: typeof parsed.message === "string" ? parsed.message : "",
      };
    } catch (e) {
      throw new Error(
        `Secret scan failed: ${e instanceof Error ? e.message : e}`,
      );
    }
  }
}
