import { useState, useEffect } from "react";
import {
  AIProvider,
  ConnectionTestResult,
  detectProviderFromKey,
  loadSavedAIConfig,
  saveAIConfig,
  clearAIConfig,
  testAIConnection,
  DEFAULT_MODELS,
} from "../lib/aiKeyConfig";

export default function GlobalApiSettings() {
  const [apiKey, setApiKey] = useState("");
  const [provider, setProvider] = useState<AIProvider | null>(null);
  const [fallbackProvider, setFallbackProvider] = useState<AIProvider | null>(null);
  const [status, setStatus] = useState<ConnectionTestResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const saved = loadSavedAIConfig();
    if (saved) {
      setApiKey(saved.apiKey);
      setProvider(saved.provider);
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
    const resolvedProvider = provider ?? fallbackProvider;
    if (!resolvedProvider) {
      setStatus({
        ok: false,
        message: "Unrecognized key format. Select your API key provider below.",
      });
      return;
    }
    setSaving(true);
    try {
      saveAIConfig(trimmed, resolvedProvider);
      setStatus({ ok: true, message: "Settings saved." });
    } catch (err: any) {
      setStatus({ ok: false, message: err?.message || "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    const trimmed = apiKey.trim();
    const resolvedProvider = provider ?? fallbackProvider;
    if (!trimmed) {
      setStatus({ ok: false, message: "Enter an API key first." });
      return;
    }
    if (!resolvedProvider) {
      setStatus({
        ok: false,
        message: "Unrecognized key format. Select your API key provider below.",
      });
      return;
    }
    setTesting(true);
    setStatus({ ok: false, message: "Testing..." });
    try {
      const result = await testAIConnection(trimmed, resolvedProvider);
      setStatus(result);
    } catch (err: any) {
      setStatus({ ok: false, message: err?.message || "Test failed." });
    } finally {
      setTesting(false);
    }
  };

  const handleClear = () => {
    setApiKey("");
    setProvider(null);
    setFallbackProvider(null);
    clearAIConfig();
    setStatus({ ok: true, message: "Configuration cleared." });
  };

  const showFallbackSelect = apiKey.trim() && !provider;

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
            onChange={(e) => setApiKey(e.target.value)}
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
              <option value="gemini">Google Gemini (keys starting with AQ. or AIza)</option>
              <option value="openrouter">OpenRouter (keys starting with sk-or-)</option>
              <option value="anthropic">Anthropic (keys starting with sk-ant-)</option>
            </select>
          </div>
        )}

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
          <p className={`text-sm ${status.ok ? "text-green-700" : "text-red-700"}`}>
            {status.message}
          </p>
        )}

        {provider && (
          <p className="text-xs text-gray-500">
            Detected provider: <strong>{provider}</strong> (model: {DEFAULT_MODELS[provider]})
          </p>
        )}
      </div>
    </div>
  );
}