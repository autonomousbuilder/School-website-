import { useState, useEffect } from "react";
import { useAppStore } from "../../stores/appStore";
import { aiProviderService } from "../../services/aiProviderService";
import { geminiService } from "../../services/geminiService";
import {
  AIProvider,
  detectProviderFromKey,
  loadSavedAIConfig,
  saveAIConfig,
  clearAIConfig,
  testAIConnection,
  DEFAULT_MODELS,
} from "../../lib/aiKeyConfig";

export default function GlobalSettings() {
  const { aiBrainProfile, setApiKey, setBrainProfile, setProviderConfig } = useAppStore();
  const [apiKey, setApiKeyInput] = useState("");
  const [brainText, setBrainText] = useState(aiBrainProfile);
  const [provider, setProvider] = useState<AIProvider | null>(null);
  const [fallbackProvider, setFallbackProvider] = useState<AIProvider | null>(null);
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const showFallbackSelect = apiKey.trim() && !provider;
  const isCustom = fallbackProvider === "custom" || provider === "custom";
  const resolvedProvider = provider ?? fallbackProvider;

  useEffect(() => {
    const saved = loadSavedAIConfig();
    if (saved) {
      setApiKeyInput(saved.apiKey);
      setProvider(saved.provider);
      setBrainText(saved.brainText ?? aiBrainProfile);
      if (saved.baseUrl && saved.provider === "custom") {
        setCustomBaseUrl(saved.baseUrl);
      }

      // Apply to runtime store / provider service so the rest of the app picks it up.
      setApiKey(saved.apiKey);
      setBrainProfile(saved.brainText ?? aiBrainProfile);
      try {
        aiProviderService.configure(
          { provider: saved.provider as any, apiKey: saved.apiKey, modelId: saved.modelId },
          saved.brainText ?? aiBrainProfile
        );
      } catch {
        // provider may not be supported by aiProviderService; config is still saved to localStorage
      }
      try {
        geminiService.configure(saved.apiKey, saved.brainText ?? aiBrainProfile);
      } catch {
        // geminiService may not be configured; config is still saved to localStorage
      }
    }
  }, []);

  useEffect(() => {
    if (apiKey.trim()) {
      const detected = detectProviderFromKey(apiKey);
      if (detected) {
        setProvider(detected);
        setFallbackProvider(null);
      } else {
        setProvider(null);
      }
    } else {
      setProvider(null);
      setFallbackProvider(null);
    }
  }, [apiKey]);

  const handleSave = () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setStatus({ ok: false, message: "Enter an API key first." });
      return;
    }
    if (!resolvedProvider) {
      setStatus({ ok: false, message: "Select your API key provider below." });
      return;
    }

    const modelId = DEFAULT_MODELS[resolvedProvider];
    const baseUrl = resolvedProvider === "custom" ? (customBaseUrl.trim() || undefined) : undefined;

    setSaving(true);
    try {
      saveAIConfig(trimmed, resolvedProvider, baseUrl, brainText);
      setApiKey(trimmed);
      setBrainProfile(brainText);
      try {
        setProviderConfig({ provider: resolvedProvider as any, apiKey: trimmed, modelId } as any);
        aiProviderService.configure({ provider: resolvedProvider as any, apiKey: trimmed, modelId }, brainText);
      } catch {
        // provider may not be supported by aiProviderService; config is still saved to localStorage
      }
      try {
        geminiService.configure(trimmed, brainText);
      } catch {
        // geminiService may not be configured; config is still saved to localStorage
      }
      setStatus({ ok: true, message: "Settings saved." });
    } catch (err: any) {
      setStatus({ ok: false, message: err?.message || "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setStatus({ ok: false, message: "Enter an API key first." });
      return;
    }
    if (!resolvedProvider) {
      setStatus({ ok: false, message: "Select your API key provider below." });
      return;
    }

    const model = DEFAULT_MODELS[resolvedProvider];
    const baseUrl =
      resolvedProvider === "custom" ? (customBaseUrl.trim() || undefined) : undefined;

    setTesting(true);
    setStatus({ ok: false, message: "Testing..." });
    try {
      const result = await testAIConnection(trimmed, resolvedProvider, model, baseUrl);
      setStatus(result);
    } catch (err: any) {
      setStatus({ ok: false, message: err?.message || "Test failed." });
    } finally {
      setTesting(false);
    }
  };

  const handleClear = () => {
    setApiKeyInput("");
    setProvider(null);
    setFallbackProvider(null);
    setCustomBaseUrl("");
    setBrainText(aiBrainProfile);
    clearAIConfig();
    setApiKey("");
    setBrainProfile(aiBrainProfile);
    setProviderConfig({ provider: "gemini", apiKey: "", modelId: DEFAULT_MODELS.gemini } as any);
    aiProviderService.configure({ provider: "gemini", apiKey: "", modelId: DEFAULT_MODELS.gemini }, aiBrainProfile);
    setStatus({ ok: true, message: "Configuration cleared." });
  };

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6 border border-gray-100">
      <h2 className="text-lg font-semibold mb-4">API Key Configuration</h2>

      <div className="space-y-3">
        <div>
          <label htmlFor="global-api-key" className="block text-sm font-medium text-gray-700 mb-1">
            API Key
          </label>
          <input
            id="global-api-key"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="Paste your API key"
            autoComplete="off"
            spellCheck={false}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono"
          />
        </div>

        {showFallbackSelect && (
          <div>
            <label htmlFor="fallback-provider" className="block text-sm font-medium text-gray-700 mb-1">
              Tell us the API key provider
            </label>
            <select
              id="fallback-provider"
              value={fallbackProvider || ""}
              onChange={(e) => setFallbackProvider((e.target.value as AIProvider) || null)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            >
              <option value="">Select provider</option>
              <option value="gemini">Gemini</option>
              <option value="openrouter">OpenRouter</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="groq">Groq</option>
              <option value="deepseek">DeepSeek</option>
              <option value="mistral">Mistral</option>
              <option value="custom">Custom (enter Base URL below)</option>
            </select>
          </div>
        )}

        {isCustom && (
          <div>
            <label htmlFor="custom-base-url" className="block text-sm font-medium text-gray-700 mb-1">
              Base URL
            </label>
            <input
              id="custom-base-url"
              type="text"
              value={customBaseUrl}
              onChange={(e) => setCustomBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            AI Brain Profile (System Instruction)
          </label>
          <textarea
            value={brainText}
            onChange={(e) => setBrainText(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm h-24 resize-y"
            placeholder="Define the AI's personality and behavior"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            onClick={handleTest}
            disabled={testing}
            className="bg-green-600 text-white px-4 py-2 rounded text-sm hover:bg-green-700 disabled:opacity-50"
          >
            {testing ? "Testing..." : "Test Connection"}
          </button>
          {apiKey && (
            <button
              onClick={handleClear}
              className="bg-gray-200 text-gray-800 px-4 py-2 rounded text-sm hover:bg-gray-300"
            >
              Clear
            </button>
          )}
        </div>

        {status && (
          <p className={`mt-2 text-sm ${status.ok ? "text-green-700" : "text-red-700"}`}>
            {status.message}
          </p>
        )}

        {provider && (
          <p className="mt-2 text-xs text-gray-500">
            Detected provider: <strong>{provider}</strong> (model: {DEFAULT_MODELS[provider]})
          </p>
        )}
        {resolvedProvider && !provider && (
          <p className="mt-2 text-xs text-gray-500">
            Selected provider: <strong>{resolvedProvider}</strong> (model: {DEFAULT_MODELS[resolvedProvider]})
          </p>
        )}
      </div>
    </div>
  );
}