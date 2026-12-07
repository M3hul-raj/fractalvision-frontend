/**
 * Zustand store for the Analyzer Lab — manages image state, processing pipeline, and results.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { StateStorage } from "zustand/middleware";
import type { AnalysisResult, ProcessingState } from "@/types/analysis";
import type { AnalyzeApiResponse } from "@/types/api";
import type { Specimen } from "@/types/specimen";

/**
 * Custom storage engine that routes state to the appropriate browser storage:
 * - Settings (analysisMode, thresholdMethod, thresholdValue, runSensitivity,
 *             selectedBoxSize, comparisonSpecimen)     → localStorage  (survives tab close)
 * - Session  (result, binaryImageUrl, lastResponse,
 *             blurLevel, denoise)                      → sessionStorage (clears on tab close)
 *   blurLevel/denoise live in session so they stay in sync with the result they generated.
 */
const splitStorage: StateStorage = {
  getItem: (name) => {
    if (typeof window === 'undefined') return null;
    try {
      const settingsStr = localStorage.getItem(`${name}-settings`);
      const sessionStr = sessionStorage.getItem(`${name}-session`);

      const parsedSettings = settingsStr ? JSON.parse(settingsStr) : { state: {} };
      const parsedSession = sessionStr ? JSON.parse(sessionStr) : { state: {} };

      return JSON.stringify({
        state: { ...parsedSettings.state, ...parsedSession.state },
        version: parsedSettings.version || 0,
      });
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === 'undefined') return;
    try {
      const parsed = JSON.parse(value);
      const state = parsed.state;

      const settingsState = {
        analysisMode: state.analysisMode,
        thresholdMethod: state.thresholdMethod,
        thresholdValue: state.thresholdValue,
        selectedBoxSize: state.selectedBoxSize,
        runSensitivity: state.runSensitivity,
        runRotationSensitivity: state.runRotationSensitivity,
        adaptiveBlockSize: state.adaptiveBlockSize,
        adaptiveC: state.adaptiveC,
        comparisonSpecimen: state.comparisonSpecimen,
      };

      const sessionState = {
        result: state.result,
        binaryImageUrl: state.binaryImageUrl,
        lastResponse: state.lastResponse,
        blurLevel: state.blurLevel,
        denoise: state.denoise,
      };

      localStorage.setItem(`${name}-settings`, JSON.stringify({ state: settingsState, version: parsed.version }));
      sessionStorage.setItem(`${name}-session`, JSON.stringify({ state: sessionState, version: parsed.version }));
    } catch {
      // Ignore storage quota or restricted-mode errors
    }
  },
  removeItem: (name) => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(`${name}-settings`);
      sessionStorage.removeItem(`${name}-session`);
    } catch {
      // Ignore restricted-mode storage errors
    }
  },
};

export interface AnalyzerStore {
  // --- State ---
  originalFile: File | null;
  originalImageUrl: string | null;
  binaryImageUrl: string | null;
  result: AnalysisResult | null;
  processing: ProcessingState;
  isAnalyzing: boolean;
  selectedBoxSize: number | null;
  thresholdMethod: 'otsu' | 'adaptive' | 'manual';
  thresholdValue: number;
  analysisMode: 'full_mask' | 'boundary' | 'texture';
  lastResponse: AnalyzeApiResponse | null;
  error: string | null;
  runSensitivity: boolean;
  runRotationSensitivity: boolean;
  comparisonSpecimen: Specimen | null;
  blurLevel: number;
  denoise: boolean;
  adaptiveBlockSize: number;
  adaptiveC: number;

  // --- Actions ---
  setFile: (file: File) => void;
  setResult: (result: AnalysisResult) => void;
  setProcessing: (updates: Partial<ProcessingState>) => void;
  setIsAnalyzing: (value: boolean) => void;
  setSelectedBoxSize: (size: number | null) => void;
  setBinaryImageUrl: (url: string | null) => void;
  setThresholdMethod: (method: 'otsu' | 'adaptive' | 'manual') => void;
  setThresholdValue: (value: number) => void;
  setAnalysisMode: (mode: 'full_mask' | 'boundary' | 'texture') => void;
  setLastResponse: (response: AnalyzeApiResponse | null) => void;
  setError: (error: string | null) => void;
  setRunSensitivity: (value: boolean) => void;
  setRunRotationSensitivity: (value: boolean) => void;
  setComparisonSpecimen: (specimen: Specimen | null) => void;
  setBlurLevel: (level: number) => void;
  setDenoise: (enabled: boolean) => void;
  setAdaptiveBlockSize: (v: number) => void;
  setAdaptiveC: (v: number) => void;
  reset: () => void;
}

const initialProcessing: ProcessingState = {
  originalImage: null,
  grayscaleImage: null,
  binaryImage: null,
  width: 0,
  height: 0,
  thresholdMethod: "otsu",
  manualThreshold: 128,
  invert: false,
  denoise: false,
  blurLevel: 0,
  analysisMode: "full_mask",
};

export const useAnalyzerStore = create<AnalyzerStore>()(
  persist(
    (set) => ({
      // --- Initial State ---
      originalFile: null,
      originalImageUrl: null,
      binaryImageUrl: null,
      result: null,
      processing: { ...initialProcessing },
      isAnalyzing: false,
      selectedBoxSize: null,
      thresholdMethod: 'otsu',
      thresholdValue: 128,
      analysisMode: 'full_mask',
      lastResponse: null,
      error: null,
      runSensitivity: false,
      runRotationSensitivity: false,
      comparisonSpecimen: null,
      blurLevel: 0,
      denoise: false,
      adaptiveBlockSize: 11,
      adaptiveC: 2,

      // --- Actions ---
      setFile: (file: File) => {
        const url = URL.createObjectURL(file);
        set((state) => {
          if (state.originalImageUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(state.originalImageUrl);
          }
          return {
            originalFile: file,
            originalImageUrl: url,
            binaryImageUrl: null,
            result: null,
            selectedBoxSize: null,
            lastResponse: null,
            error: null,
          };
        });
      },

      setResult: (result: AnalysisResult) => {
        set({
          result,
          isAnalyzing: false,
          selectedBoxSize: result.box_sizes && result.box_sizes.length > 0 ? result.box_sizes[0] : null,
        });
      },

      setProcessing: (updates: Partial<ProcessingState>) => {
        set((state) => ({
          processing: { ...state.processing, ...updates },
        }));
      },

      setIsAnalyzing: (value: boolean) => {
        set({ isAnalyzing: value });
      },

      setSelectedBoxSize: (size: number | null) => {
        set({ selectedBoxSize: size });
      },

      setBinaryImageUrl: (url: string | null) => {
        set({ binaryImageUrl: url });
      },

      setThresholdMethod: (method) => {
        set({ thresholdMethod: method });
      },

      setThresholdValue: (value) => {
        set({ thresholdValue: value });
      },

      setAnalysisMode: (mode) => {
        set({ analysisMode: mode });
      },

      setLastResponse: (response) => {
        set({ lastResponse: response });
      },

      setError: (error) => {
        set({ error });
      },

      setRunSensitivity: (value) => {
        set({ runSensitivity: value });
      },

      setRunRotationSensitivity: (value) => {
        set({ runRotationSensitivity: value });
      },

      setComparisonSpecimen: (specimen) => {
        set({ comparisonSpecimen: specimen });
      },

      setBlurLevel: (level) => {
        set({ blurLevel: level });
      },

      setDenoise: (enabled) => {
        set({ denoise: enabled });
      },

      setAdaptiveBlockSize: (v) => {
        set({ adaptiveBlockSize: v });
      },

      setAdaptiveC: (v) => {
        set({ adaptiveC: v });
      },

      reset: () => {
        set((state) => {
          if (state.originalImageUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(state.originalImageUrl);
          }
          return {
            originalFile: null,
            originalImageUrl: null,
            binaryImageUrl: null,
            result: null,
            processing: { ...initialProcessing },
            isAnalyzing: false,
            selectedBoxSize: null,
            lastResponse: null,
            error: null,
            blurLevel: 0,
            denoise: false,
          };
        });
      },
    }),
    {
      name: 'fractalvision-store',
      storage: createJSONStorage(() => splitStorage),
    }
  )
);
