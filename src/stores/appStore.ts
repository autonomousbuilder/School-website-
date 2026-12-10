import { create } from "zustand";
import { AppSettings, AIProviderConfig } from "../types";

export interface AppState extends AppSettings {
  aiProviderConfig: AIProviderConfig | null;
  setApiKey: (key: string) => void;
  setBrainProfile: (profile: string) => void;
  setProviderConfig: (config: AIProviderConfig) => void;
  resetSettings: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  geminiApiKey: "",
  aiBrainProfile: "You are a patient and helpful AI teaching assistant.",
  aiProviderConfig: null,
  setApiKey: (key: string) => set({ geminiApiKey: key }),
  setBrainProfile: (profile: string) => set({ aiBrainProfile: profile }),
  setProviderConfig: (config: AIProviderConfig) => set({ aiProviderConfig: config }),
  resetSettings: () =>
    set({
      geminiApiKey: "",
      aiBrainProfile: "You are a patient and helpful AI teaching assistant.",
      aiProviderConfig: null,
    }),
}));