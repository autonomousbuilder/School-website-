import { useState, useEffect } from "react";
import { useAppStore } from "../../stores/appStore";
import { aiProviderService, detectProvider } from "../../services/aiProviderService";
import { isValidApiKey } from "../../lib/utils";
import GlobalApiSettings from "../GlobalApiSettings";

export default function GlobalSettings() {
  const { geminiApiKey, aiBrainProfile, aiProviderConfig, setApiKey, setBrainProfile, setProviderConfig } = useAppStore();
  const [localApiKey, setLocalApiKey] = useState(geminiApiKey);
  const [localBrainProfile, setLocalBrainProfile] = useState(aiBrainProfile);
  const [localModelId, setLocalModelId] = useState<string>(aiProviderConfig?.modelId ?? "");
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    setLocalApiKey(geminiApiKey);
    setLocalBrainProfile(aiBrainProfile);
  }, [geminiApiKey, aiBrainProfile]);

  useEffect(() => {
    if (aiProviderConfig) {
      setLocalModelId(aiProviderConfig.modelId ?? "");
    }
  }, [aiProviderConfig]);

  const handleSave = () => {
    if (!isValidApiKey(localApiKey)) {
      setStatus("API key must be at least 10 characters");
      return;
    }
    setApiKey(localApiKey);
    setBrainProfile(localBrainProfile);
    const provider = detectProvider(localApiKey);
    const modelId = localModelId.trim() || undefined;
    setProviderConfig({ provider, apiKey: localApiKey, modelId });
    aiProviderService.configure({ provider, apiKey: localApiKey, modelId }, localBrainProfile);
    setStatus("Settings saved");
  };

  const handleTest = async () => {
    if (!isValidApiKey(localApiKey)) {
      setStatus("Invalid API key");
      return;
    }
    try {
      setStatus("Testing...");
      const response = await aiProviderService.generateContent({
        messages: [{ role: "user", content: "Say 'Hello'" }],
        temperature: 0,
      });
      setStatus(`Test OK: ${response.content.slice(0, 50)}`);
    } catch (err: any) {
      setStatus(`Test failed: ${err.message}`);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6">
      <h2 className="text-lg font-semibold mb-4">Global Settings</h2>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Gemini API Key
        </label>
        <input
          type="password"
          value={localApiKey}
          onChange={(e) => setLocalApiKey(e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
          placeholder="Enter your Gemini API key"
        />
      </div>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          AI Brain Profile (System Instruction)
        </label>
        <textarea
          value={localBrainProfile}
          onChange={(e) => setLocalBrainProfile(e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm h-24 resize-y"
          placeholder="Define the AI's personality and behavior"
        />
      </div>

      <div className="flex gap-2">
        <button
          onClick={handleSave}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
        >
          Save
        </button>
        <button
          onClick={handleTest}
          className="bg-green-600 text-white px-4 py-2 rounded text-sm hover:bg-green-700"
        >
          Test Connection
        </button>
      </div>

      {status && <p className="mt-3 text-sm text-gray-600">{status}</p>}

      <GlobalApiSettings />
    </div>
  );
}