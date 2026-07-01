import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { ProviderModelCapabilities } from "@/shared/types/modelConfig";
import type { HeaderDraftRow } from "../providerPageHelpers";

export type BooleanCapabilityKey =
  | "supportsVision"
  | "supportsTools"
  | "supportsReasoning"
  | "supportsXHighEffort"
  | "supportsMaxEffort";

export type CapabilityNumberKey =
  | "contextWindow"
  | "maxOutputTokens"
  | "defaultThinkingBudget"
  | "thinkingBudgetCap";

export function freshCapabilityNumberDirty(): Record<CapabilityNumberKey, boolean> {
  return {
    contextWindow: false,
    maxOutputTokens: false,
    defaultThinkingBudget: false,
    thinkingBudgetCap: false,
  };
}

export function recordToHeaderRows(
  rec: Record<string, string>,
  genId: () => string
): HeaderDraftRow[] {
  const entries = Object.entries(rec).filter(([k]) => k.trim());
  if (entries.length === 0) return [{ id: genId(), name: "", value: "" }];
  return entries.map(([name, value]) => ({ id: genId(), name, value }));
}

export function readCapabilityBoolean(
  capabilities: ProviderModelCapabilities | undefined,
  key: BooleanCapabilityKey
): boolean | undefined {
  if (!capabilities) return undefined;
  const record = capabilities as Record<string, unknown>;
  const value = record[key];
  return typeof value === "boolean" ? value : undefined;
}

export function readConfiguredCapabilityBoolean(
  capabilities: ProviderModelCapabilities | undefined,
  key: BooleanCapabilityKey
): boolean | null | undefined {
  if (!capabilities) return undefined;
  const record = capabilities as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, key)) {
    const value = record[key];
    return typeof value === "boolean" || value === null ? value : undefined;
  }
  return undefined;
}

export function readCapabilityNumber(
  capabilities: ProviderModelCapabilities | undefined,
  keys: readonly (keyof ProviderModelCapabilities)[],
  options?: { allowZero?: boolean }
): number | undefined {
  if (!capabilities) return undefined;
  const record = capabilities as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      (value > 0 || (options?.allowZero === true && value === 0))
    ) {
      return value;
    }
  }
  return undefined;
}

export function readConfiguredCapabilityNumber(
  capabilities: ProviderModelCapabilities | undefined,
  keys: readonly (keyof ProviderModelCapabilities)[],
  options?: { allowZero?: boolean }
): number | null | undefined {
  if (!capabilities) return undefined;
  const record = capabilities as Record<string, unknown>;
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
    const value = record[key];
    if (value === null) return null;
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      (value > 0 || (options?.allowZero === true && value === 0))
    ) {
      return value;
    }
  }
  return undefined;
}

export function stableHeaderRecordSignature(record: Record<string, string>): string {
  return JSON.stringify(
    Object.entries(record).sort(([left], [right]) => left.localeCompare(right))
  );
}

export function useResetDraftCommitGuard() {
  const resetDraftCommitGuardRef = useRef(false);
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beginResetDraftGuard = useCallback(() => {
    resetDraftCommitGuardRef.current = true;
    if (releaseTimerRef.current) {
      clearTimeout(releaseTimerRef.current);
      releaseTimerRef.current = null;
    }
  }, []);
  const releaseResetDraftGuardSoon = useCallback(() => {
    if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
    releaseTimerRef.current = setTimeout(() => {
      resetDraftCommitGuardRef.current = false;
      releaseTimerRef.current = null;
    }, 0);
  }, []);
  useEffect(
    () => () => {
      if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
    },
    []
  );
  return { resetDraftCommitGuardRef, beginResetDraftGuard, releaseResetDraftGuardSoon };
}

export interface PortalPanelRect {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
}

export function usePopoverPortalPanelRect(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>
): PortalPanelRect | null {
  const [portalPanelRect, setPortalPanelRect] = useState<PortalPanelRect | null>(null);
  const updatePortalPanelRect = useCallback(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const margin = 10;
    const width = Math.min(window.innerWidth - 2 * margin, 24 * 16);
    let left = rect.right - width;
    left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
    const estimatedPanelHeight = Math.min(window.innerHeight * 0.82, 672);
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    if (spaceBelow < estimatedPanelHeight && spaceAbove > spaceBelow) {
      setPortalPanelRect({ bottom: window.innerHeight - rect.top + 8, left, width });
    } else {
      setPortalPanelRect({ top: rect.bottom + 8, left, width });
    }
  }, [open, triggerRef]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePortalPanelRect();
    window.addEventListener("resize", updatePortalPanelRect);
    window.addEventListener("scroll", updatePortalPanelRect, true);
    return () => {
      window.removeEventListener("resize", updatePortalPanelRect);
      window.removeEventListener("scroll", updatePortalPanelRect, true);
    };
  }, [open, updatePortalPanelRect]);

  return portalPanelRect;
}
