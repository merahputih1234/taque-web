"use client";

import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from "react";

type AmountInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step"> & {
  /** Controlled value, as a number or a plain number string ("15000.5"). */
  value?: number | string | null;
  defaultValue?: number | string | null;
  /** Receives the plain number string ("15000.5"), or "" when the field is empty. */
  onValueChange?: (value: string) => void;
  min?: number | string;
  max?: number | string;
  /** Allow up to two decimals, typed after a comma. */
  allowDecimal?: boolean;
};

const formatter = new Intl.NumberFormat("id-ID");

/** "0012.500,5" → { plain: "12500.5", display: "12.500,5" } */
function normalize(input: string, allowDecimal: boolean) {
  const [rawInteger, ...rest] = input.replace(/[^\d,]/g, "").split(",");
  const integer = rawInteger.replace(/^0+(?=\d)/, "");
  const hasComma = allowDecimal && rest.length > 0;
  const decimals = hasComma ? rest.join("").slice(0, 2) : "";
  const integerOut = integer === "" && hasComma ? "0" : integer;
  const integerDisplay = integerOut === "" ? "" : formatter.format(Number(integerOut));
  return {
    plain: integerOut === "" ? "" : decimals ? `${integerOut}.${decimals}` : integerOut,
    display: hasComma ? `${integerDisplay},${decimals}` : integerDisplay,
  };
}

function toDisplay(value: number | string | null | undefined, allowDecimal: boolean) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  const [integer, decimals] = String(allowDecimal ? Math.round(number * 100) / 100 : Math.trunc(number)).split(".");
  return normalize(decimals ? `${integer},${decimals}` : integer, allowDecimal).display;
}

function digitsBefore(text: string, position: number) {
  return text.slice(0, position).replace(/[^\d,]/g, "").length;
}

function positionAfterDigits(text: string, count: number) {
  if (count <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < text.length; index++) {
    if (/[\d,]/.test(text[index])) seen++;
    if (seen === count) return index + 1;
  }
  return text.length;
}

/**
 * Money field: no leading zeros, can be emptied, shows thousand separators,
 * and submits the plain number under `name` for FormData forms.
 */
export function AmountInput({
  value,
  defaultValue,
  onValueChange,
  name,
  min,
  max,
  allowDecimal = false,
  required,
  ...rest
}: AmountInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const caretDigits = useRef<number | null>(null);
  const [text, setText] = useState(() => toDisplay(value ?? defaultValue, allowDecimal));
  const plain = normalize(text, allowDecimal).plain;

  // Follow outside changes (a reset, a prefilled draft) without fighting what the user is typing.
  const [lastValue, setLastValue] = useState(value);
  if (value !== undefined && value !== lastValue) {
    setLastValue(value);
    if (Number(value ?? 0) !== Number(plain || 0)) setText(toDisplay(value, allowDecimal));
  }

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (caretDigits.current === null || !input || document.activeElement !== input) return;
    const position = positionAfterDigits(text, caretDigits.current);
    input.setSelectionRange(position, position);
    caretDigits.current = null;
  }, [text]);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const number = Number(plain);
    let message = "";
    if (plain !== "" && min !== undefined && number < Number(min)) message = `Nominal minimal ${toDisplay(min, true)}.`;
    else if (plain !== "" && max !== undefined && number > Number(max)) message = `Nominal maksimal ${toDisplay(max, true)}.`;
    input.setCustomValidity(message);
  }, [plain, min, max]);

  return (
    <>
      <input
        {...rest}
        ref={inputRef}
        type="text"
        inputMode={allowDecimal ? "decimal" : "numeric"}
        autoComplete="off"
        required={required}
        value={text}
        onChange={(event) => {
          const next = normalize(event.target.value, allowDecimal);
          caretDigits.current = digitsBefore(event.target.value, event.target.selectionStart ?? event.target.value.length);
          setText(next.display);
          onValueChange?.(next.plain);
        }}
      />
      {name && <input type="hidden" name={name} value={plain}/>}
    </>
  );
}
