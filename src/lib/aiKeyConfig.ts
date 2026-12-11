export type AIProvider = "gemini" | "openrouter" | "anthropic";

export interface SavedAIConfig {
  provider: AIProvider;
  apiKey: string;
  modelId: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
}

const STORAGE_KEY = "global_ai_config_v1";

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  gemini: "gemini-3.5-flash-lite",
  openrouter: "openrouter/free",
  anthropic: "claude-sonnet-4-5",
};

export function detectProviderFromKey(rawKey: string): AIProvider | null {
  const key = rawKey.trim();
  if (!key) return null;
  if (key.startsWith("AQ.") || key.startsWith("AIza")) return "gemini";
  if (key.startsWith("sk-or-")) return "openrouter";
  if (key.startsWith("sk-ant-")) return "anthropic";
  return null;
}

export function loadSavedAIConfig(): SavedAIConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedAIConfig;
    if (!parsed || !parsed.provider || !parsed.apiKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAIConfig(apiKey: string, provider: AIProvider): void {
  const trimmedKey = apiKey.trim();
  const modelId = DEFAULT_MODELS[provider];
  const config: SavedAIConfig = { provider, apiKey: trimmedKey, modelId };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function clearAIConfig(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export async function testAIConnection(
  rawKey: string,
  resolvedProvider?: AIProvider | null,
  customModel?: string
): Promise<ConnectionTestResult> {
  const apiKey = rawKey.trim();

  if (!apiKey) {
    return { ok: false, message: "Enter an API key first." };
  }

  const provider = resolvedProvider ?? detectProviderFromKey(apiKey);
  if (!provider) {
    return {
      ok: false,
      message: "Unrecognized key format. Select your API key provider below.",
    };
  }

  const model = customModel?.trim() || DEFAULT_MODELS[provider];

  try {
    if (provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: "Reply with OK" }] }],
          generationConfig: { maxOutputTokens: 8 },
        }),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        return {
          ok: false,
          message: `Gemini API error: ${response.status} ${response.statusText} ${errText}`,
        };
      }
      return { ok: true, message: "Connection successful." };
    }

    if (provider === "openrouter") {
      const url = "https://openrouter.ai/api/v1/chat/completions";
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: "Reply with OK" }],
          max_tokens: 8,
        }),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        return {
          ok: false,
          message: `OpenRouter API error: ${response.status} ${response.statusText} ${errText}`,
        };
      }
      return { ok: true, message: "Connection successful." };
    }

    if (provider === "anthropic") {
      const url = "https://api.anthropic.com/v1/messages";
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model,
          max_tokens: 8,
          messages: [{ role: "user", content: "Reply with OK" }],
        }),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        return {
          ok: false,
          message: `Anthropic API error: ${response.status} ${response.statusText} ${errText}`,
        };
      }
      return { ok: true, message: "Connection successful." };
    }

    return { ok: false, message: "Unrecognized key format. Select your API key provider below." };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || "Connection test failed.",
    };
  }
}