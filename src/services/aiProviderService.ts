import {
  AIProvider,
  AIProviderConfig,
  GeminiResponse,
} from "../types";

// ── Provider detection & defaults ──────────────────────────────────────────

export function detectProvider(apiKey: string): AIProvider {
  const trimmed = apiKey.trim();
  if (trimmed.startsWith("sk-or-")) return "openrouter";
  if (trimmed.startsWith("AIza")) return "gemini";
  if (trimmed.startsWith("gsk_")) return "groq";
  if (trimmed.startsWith("sk-")) return "openai";
  throw new Error(
    "Unrecognized API key prefix. Expected sk-or- (OpenRouter), AIza (Gemini), gsk_ (Groq), or sk- (OpenAI)."
  );
}

export function getDefaultModel(provider: AIProvider): string {
  switch (provider) {
    case "openrouter":
      return "google/gemma-4-26b-a4b-it:free";
    case "gemini":
      return "gemini-3.5-flash-lite";
    case "groq":
      return "llama-3.3-70b-versatile";
    case "openai":
      return "gpt-4o-mini";
  }
}

export function getProviderBaseUrl(provider: AIProvider): string {
  switch (provider) {
    case "openrouter":
      return "https://openrouter.ai/api/v1/chat/completions";
    case "gemini":
      return "https://generativelanguage.googleapis.com/v1beta";
    case "groq":
      return "https://api.groq.com/openai/v1/chat/completions";
    case "openai":
      return "https://api.openai.com/v1/chat/completions";
  }
}

export function getProviderLabel(provider: AIProvider): string {
  switch (provider) {
    case "openrouter":
      return "OpenRouter";
    case "gemini":
      return "Google Gemini";
    case "groq":
      return "Groq";
    case "openai":
      return "OpenAI";
  }
}

// ── Universal AI Provider Service ──────────────────────────────────────────

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface GenerateContentRequest {
  messages: ChatMessage[];
  temperature?: number;
  responseMimeType?: "text/plain" | "application/json";
  responseSchema?: any;
  abortSignal?: AbortSignal;
}

interface GenerateContentResponse {
  content: string;
  raw?: any;
}

export class AIProviderService {
  private config: AIProviderConfig | null = null;
  private systemInstruction: string = "";

  configure(config: AIProviderConfig, systemInstruction: string = "") {
    this.config = config;
    this.systemInstruction = systemInstruction;
  }

  isConfigured(): boolean {
    return this.config !== null && this.config.apiKey.trim().length > 0;
  }

  getProvider(): AIProvider | null {
    return this.config ? this.config.provider : null;
  }

  getModelId(): string {
    if (!this.config) return "";
    return this.config.modelId?.trim() || getDefaultModel(this.config.provider);
  }

  /** Test connection and return exact error message on failure */
  async testConnection(): Promise<{ ok: boolean; message: string }> {
    if (!this.isConfigured()) {
      return { ok: false, message: "API key not configured" };
    }
    try {
      await this.generateContent({
        messages: [{ role: "user", content: "Say 'Hello'" }],
        temperature: 0,
      });
      return { ok: true, message: "Connection successful" };
    } catch (err: any) {
      return { ok: false, message: err?.message || "Unknown error" };
    }
  }

  /** Unified generateContent across all providers */
  async generateContent(request: GenerateContentRequest): Promise<GenerateContentResponse> {
    if (!this.config) throw new Error("AI provider not configured");
    const { provider, apiKey, modelId } = this.config;
    const model = modelId?.trim() || getDefaultModel(provider);
    const abortSignal = request.abortSignal;

    switch (provider) {
      case "openrouter":
        return this.callOpenRouter({ ...request, model, apiKey, abortSignal });
      case "gemini":
        return this.callGemini({ ...request, model, apiKey, abortSignal });
      case "groq":
        return this.callGroq({ ...request, model, apiKey, abortSignal });
      case "openai":
        return this.callOpenAI({ ...request, model, apiKey, abortSignal });
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // OpenRouter
  // ─────────────────────────────────────────────────────────────────────────
  private async callOpenRouter(params: {
    messages: ChatMessage[];
    model: string;
    apiKey: string;
    temperature?: number;
    responseMimeType?: "text/plain" | "application/json";
    responseSchema?: any;
    abortSignal?: AbortSignal;
  }): Promise<GenerateContentResponse> {
    const url = getProviderBaseUrl("openrouter");
    const body: any = {
      model: params.model,
      messages: [
        this.systemInstruction ? { role: "system", content: this.systemInstruction } : null,
        ...params.messages.map((m) => ({ role: m.role, content: m.content })),
      ].filter(Boolean),
      temperature: params.temperature ?? 0.7,
    };
    if (params.responseMimeType === "application/json") {
      body.response_format = { type: "json_object" };
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
        "HTTP-Referer": window.location.origin,
        "X-Title": "School Website",
      },
      body: JSON.stringify(body),
      signal: params.abortSignal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`OpenRouter API error: ${response.status} ${response.statusText} ${errText}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content ?? "";
    return { content, raw: data };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Google Gemini
  // ─────────────────────────────────────────────────────────────────────────
  private async callGemini(params: {
    messages: ChatMessage[];
    model: string;
    apiKey: string;
    temperature?: number;
    responseMimeType?: "text/plain" | "application/json";
    responseSchema?: any;
    abortSignal?: AbortSignal;
  }): Promise<GenerateContentResponse> {
    // First, resolve the actual model name if using auto (query available models)
    let model = params.model;
    if (model === "gemini-3.5-flash-lite") {
      model = await this.resolveGeminiModel(params.apiKey, params.abortSignal);
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

    // Convert chat messages to Gemini contents
    const contents: any[] = [];
    let systemInstruction: any = undefined;

    if (this.systemInstruction) {
      systemInstruction = { parts: [{ text: this.systemInstruction }] };
    }

    for (const msg of params.messages) {
      if (msg.role === "system") {
        if (!systemInstruction) {
          systemInstruction = { parts: [{ text: msg.content }] };
        }
      } else if (msg.role === "user") {
        contents.push({ role: "user", parts: [{ text: msg.content }] });
      } else if (msg.role === "assistant") {
        contents.push({ role: "model", parts: [{ text: msg.content }] });
      }
    }

    const body: any = {
      contents,
      generationConfig: {
        temperature: params.temperature ?? 0.7,
        ...(params.responseMimeType === "application/json"
          ? { responseMimeType: "application/json" }
          : {}),
      },
    };
    if (systemInstruction) body.systemInstruction = systemInstruction;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: params.abortSignal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Gemini API error: ${response.status} ${response.statusText} ${errText}`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts
      ?.map((p: any) => p.text ?? "")
      .join("") ?? "";
    return { content: text, raw: data };
  }

  /** Resolve an active Gemini model supporting generateContent */
  private async resolveGeminiModel(apiKey: string, abortSignal?: AbortSignal): Promise<string> {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(url, { signal: abortSignal });
      if (!response.ok) throw new Error(`Gemini models list: ${response.status} ${response.statusText}`);
      const data = await response.json();
      const models = data?.models ?? [];
      const generateContentModels = models
        .filter((m: any) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent")
        )
        .sort((a: any, b: any) => {
          // Prefer newer flash/pro models
          const nameA = a.name?.toLowerCase() ?? "";
          const nameB = b.name?.toLowerCase() ?? "";
          const score = (n: string) => {
            if (n.includes("2.5")) return 3;
            if (n.includes("1.5")) return 2;
            if (n.includes("pro")) return 1;
            return 0;
          };
          return score(nameB) - score(nameA);
        });

      if (generateContentModels.length > 0) {
        const best = generateContentModels[0];
        // Strip "models/" prefix if present
        return best.name?.replace("models/", "") ?? "gemini-3.5-flash-lite";
      }
    } catch {
      // Fall back to default
    }
    return "gemini-3.5-flash-lite";
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Groq
  // ─────────────────────────────────────────────────────────────────────────
  private async callGroq(params: {
    messages: ChatMessage[];
    model: string;
    apiKey: string;
    temperature?: number;
    responseMimeType?: "text/plain" | "application/json";
    responseSchema?: any;
    abortSignal?: AbortSignal;
  }): Promise<GenerateContentResponse> {
    const url = getProviderBaseUrl("groq");
    const body: any = {
      model: params.model,
      messages: [
        this.systemInstruction ? { role: "system", content: this.systemInstruction } : null,
        ...params.messages.map((m) => ({ role: m.role, content: m.content })),
      ].filter(Boolean),
      temperature: params.temperature ?? 0.7,
    };
    if (params.responseMimeType === "application/json") {
      body.response_format = { type: "json_object" };
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: params.abortSignal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Groq API error: ${response.status} ${response.statusText} ${errText}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content ?? "";
    return { content, raw: data };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // OpenAI
  // ─────────────────────────────────────────────────────────────────────────
  private async callOpenAI(params: {
    messages: ChatMessage[];
    model: string;
    apiKey: string;
    temperature?: number;
    responseMimeType?: "text/plain" | "application/json";
    responseSchema?: any;
    abortSignal?: AbortSignal;
  }): Promise<GenerateContentResponse> {
    const url = getProviderBaseUrl("openai");
    const body: any = {
      model: params.model,
      messages: [
        this.systemInstruction ? { role: "system", content: this.systemInstruction } : null,
        ...params.messages.map((m) => ({ role: m.role, content: m.content })),
      ].filter(Boolean),
      temperature: params.temperature ?? 0.7,
    };
    if (params.responseMimeType === "application/json") {
      body.response_format = { type: "json_object" };
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: params.abortSignal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText} ${errText}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content ?? "";
    return { content, raw: data };
  }

  // Legacy-compatible wrapper (contents format used by old geminiService)
  async generateContentLegacy(request: {
    contents: Array<{ role: string; parts: Array<{ text?: string }> }>;
    generationConfig?: Record<string, unknown>;
  }): Promise<GeminiResponse> {
    const messages: ChatMessage[] = request.contents.map((c) =>
      c.parts.map((p) => ({ role: c.role as any, content: p.text ?? "" }))
    ).flat();

    const response = await this.generateContent({
      messages,
      temperature: 0.7,
      responseMimeType: request.generationConfig?.responseMimeType as any,
    });

    return { content: response.content };
  }
}

export const aiProviderService = new AIProviderService();
