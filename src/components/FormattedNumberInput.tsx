"use client";

import type { InputHTMLAttributes } from "react";
import { zeroSelectInputProps } from "@/features/plans/plan-helpers";
import {
  formatIdrInputDisplay,
  parseIdrInputValue,
} from "@/features/plans/studio-enh14-helpers";

export interface FormattedNumberInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  /** Raw numeric string (e.g. `"8500000"` or `"1250.5"`). */
  value: string;
  /** Called with clean numeric string ready for API payloads. */
  onValueChange: (raw: string) => void;
  allowDecimal?: boolean;
}

/**
 * Reusable controlled numeric input displaying Indonesian dot thousand separators
 * (`8.500.000`) while emitting clean decimal strings to form state & APIs.
 */
export function FormattedNumberInput({
  value,
  onValueChange,
  allowDecimal = true,
  className = "",
  onFocus,
  onMouseUp,
  ...rest
}: FormattedNumberInputProps) {
  const displayValue = formatIdrInputDisplay(value);

  return (
    <input
      {...rest}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      value={displayValue}
      onFocus={(e) => {
        zeroSelectInputProps.onFocus(e);
        onFocus?.(e);
      }}
      onMouseUp={(e) => {
        zeroSelectInputProps.onMouseUp(e);
        onMouseUp?.(e);
      }}
      onChange={(e) => onValueChange(parseIdrInputValue(e.target.value, allowDecimal))}
      className={className}
    />
  );
}
