"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  simulateProductPlan,
  suggestProductPlanCode,
  type CodeSuggestionDto,
  type PlanSimulationOutputDto,
} from "@/lib/product-studio-api";
import {
  formLinesToPayload,
  formToSimulatePayload,
  getScenarioValidationError,
  type PlanScenarioFormState,
} from "./plan-helpers";

/**
 * Manages Product Studio live fullscreen mode (CSS zen overlay + optional Fullscreen API + Esc).
 */
export function useStudioFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (typeof document !== "undefined") {
        if (next && !document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        } else if (!next && document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) setIsFullscreen(false);
    };
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, [isFullscreen]);

  return { isFullscreen, toggleFullscreen };
}

/**
 * Debounced DB-verified code generator (`RND-<INISIAL>-NN`) and uniqueness checker.
 */
export function useStudioCodeCheck(params: {
  enabled: boolean;
  mode: "create" | "edit";
  planId?: string;
  planName: string;
  planCode: string;
  codeManual: boolean;
  auth: TenantAuthOptions;
  onAutoFill: (code: string) => void;
  onManualGenerate: (code: string) => void;
}) {
  const { enabled, mode, planId, planName, planCode, codeManual, auth, onAutoFill, onManualGenerate } = params;
  const [codeCheck, setCodeCheck] = useState<CodeSuggestionDto | null>(null);
  const [codeChecking, setCodeChecking] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleGenerateCode = useCallback(() => {
    if (!enabled) return;
    if (!planName.trim()) {
      setCodeCheck(null);
      onAutoFill("");
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setCodeChecking(true);
    suggestProductPlanCode(auth, { name: planName.trim(), excludeId: planId }, ctrl.signal)
      .then((res) => {
        if (ctrl.signal.aborted) return;
        setCodeCheck(res.data);
        onManualGenerate(res.data.suggested_code);
        setCodeChecking(false);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setCodeChecking(false);
      });
  }, [enabled, auth, planName, planId, onAutoFill, onManualGenerate]);

  useEffect(() => {
    if (!enabled) return;
    const trimmedName = planName.trim();
    const trimmedCode = planCode.trim();

    // Prevent ghost codes: in auto mode, clearing Nama clears Kode immediately.
    if (mode === "create" && !codeManual && !trimmedName) {
      abortRef.current?.abort();
      setCodeCheck(null);
      setCodeChecking(false);
      if (trimmedCode) onAutoFill("");
      return;
    }
    if (!trimmedName && !trimmedCode) {
      setCodeCheck(null);
      return;
    }
    if (mode === "create" && !codeManual && trimmedName.length < 2) {
      setCodeCheck(null);
      return;
    }

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setCodeChecking(true);
      const sendCode = mode === "create" && !codeManual ? undefined : trimmedCode || undefined;
      suggestProductPlanCode(auth, { name: trimmedName, code: sendCode, excludeId: planId }, ctrl.signal)
        .then((res) => {
          if (ctrl.signal.aborted) return;
          setCodeCheck(res.data);
          if (mode === "create" && !codeManual && res.data.suggested_code) {
            onAutoFill(res.data.suggested_code);
          }
          setCodeChecking(false);
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setCodeChecking(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [enabled, mode, codeManual, planName, planCode, planId, auth, onAutoFill]);

  return { codeCheck, codeChecking, handleGenerateCode };
}

/**
 * Debounced stateless server simulation (`POST /api/v1/product-plans/simulate`)
 * with previous-HPP tracking for live delta indicators (`↑ +Rp` / `↓ -Rp`).
 */
export function useStudioSimulation(params: {
  enabled: boolean;
  planCode: string;
  scenForm: PlanScenarioFormState;
  auth: TenantAuthOptions;
}) {
  const { enabled, planCode, scenForm, auth } = params;
  const [simData, setSimData] = useState<PlanSimulationOutputDto | null>(null);
  const [prevHppLow, setPrevHppLow] = useState<number | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<Error | null>(null);
  const lastHppRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const validLineCount = formLinesToPayload(scenForm.lines).length;

  useEffect(() => {
    if (!enabled || validLineCount === 0) {
      setSimData(null);
      setSimError(null);
      lastHppRef.current = null;
      setPrevHppLow(null);
      return;
    }
    const validationMsg = getScenarioValidationError(scenForm);
    if (validationMsg) {
      abortRef.current?.abort();
      setSimLoading(false);
      setSimError(new Error(validationMsg));
      return;
    }
    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setSimLoading(true);
      setSimError(null);
      simulateProductPlan(auth, formToSimulatePayload(planCode, scenForm), ctrl.signal)
        .then((res) => {
          if (ctrl.signal.aborted) return;
          const nextHpp = Number(res.data.active_hpp_unit_low);
          if (lastHppRef.current !== null && Math.abs(nextHpp - lastHppRef.current) >= 1) {
            setPrevHppLow(lastHppRef.current);
          }
          lastHppRef.current = nextHpp;
          setSimData(res.data);
          setSimLoading(false);
        })
        .catch((err) => {
          if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
          setSimError(err instanceof Error ? err : new Error("Gagal menghitung simulasi."));
          setSimLoading(false);
        });
    }, 280);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [enabled, auth, planCode, scenForm, validLineCount]);

  return { simData, prevHppLow, simLoading, simError, validLineCount };
}
