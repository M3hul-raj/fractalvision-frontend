import { useEffect, useRef } from "react";
import { useAnalyzerStore } from "@/store/analyzerStore";
import { analyzeImage } from "@/lib/api/client";

export function useAutoAnalyze() {
  const {
    originalFile,
    thresholdMethod,
    thresholdValue,
    analysisMode,
    runSensitivity,
    runRotationSensitivity,
    blurLevel,
    denoise,
    adaptiveBlockSize,
    adaptiveC,
    setIsAnalyzing,
    setResult,
    setLastResponse,
    setBinaryImageUrl,
    setError,
  } = useAnalyzerStore();

  const triggerAnalysis = async (file: File) => {
    setError(null);
    setIsAnalyzing(true);
    try {
      const res = await analyzeImage(file, {
        analysisMode,
        thresholdMethod,
        thresholdValue,
        runSensitivity,
        runRotationSensitivity,
        blurLevel,
        denoise,
        adaptiveBlockSize,
        adaptiveC,
      });
      setResult({
        ...res.result,
        sensitivity: res.sensitivity ?? null,
        rotation_sensitivity: res.rotation_sensitivity ?? null,
      });
      setLastResponse(res);
      if (res.binary_image_b64) {
        setBinaryImageUrl(`data:image/png;base64,${res.binary_image_b64}`);
      }
    } catch (err: unknown) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : "Failed to auto-analyze image";
      setError(errorMessage);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const prevThresholdMethodRef = useRef(thresholdMethod);

  // Watch for thresholdMethod, analysisMode, runSensitivity, blurLevel, denoise
  useEffect(() => {
    const methodChanged = prevThresholdMethodRef.current !== thresholdMethod;
    prevThresholdMethodRef.current = thresholdMethod;
    if (!originalFile) return;
    if (methodChanged && analysisMode !== "full_mask") return;
    triggerAnalysis(originalFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thresholdMethod, analysisMode, runSensitivity, runRotationSensitivity, blurLevel, denoise]);

  // Watch for thresholdValue (debounced)
  useEffect(() => {
    if (!originalFile || analysisMode !== "full_mask" || thresholdMethod !== "manual") return;
    const timer = setTimeout(() => {
      triggerAnalysis(originalFile);
    }, 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thresholdValue]);

  // Watch for adaptiveBlockSize / adaptiveC (debounced)
  useEffect(() => {
    if (!originalFile || analysisMode !== "full_mask" || thresholdMethod !== "adaptive") return;
    const timer = setTimeout(() => {
      triggerAnalysis(originalFile);
    }, 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adaptiveBlockSize, adaptiveC]);
}
