"use client";

import { cloneElement, isValidElement, useId, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  label: ReactNode;
  required?: boolean;
  error?: string;
  children: ReactNode;
  className?: string;
}

export function FormField({ label, required, error, children, className }: FormFieldProps) {
  const fieldId = useId();
  const errorId = fieldId + "-error";
  const control = isValidElement<{ id?: string; "aria-describedby"?: string; "aria-required"?: boolean }>(children)
    && (children.type === Input || children.type === "input" || children.type === "textarea" || children.type === "select")
    ? children : null;
  const controlId = control?.props.id ?? fieldId;
  const Label = control ? "label" : "div";
  return (
    <div className={cn("space-y-2", className)}>
      <Label className="block text-sm font-medium" htmlFor={control ? controlId : undefined}>
        {label}
        {required && (
          <span className="text-destructive ml-1" aria-hidden="true">
            *
          </span>
        )}
        {required && !control && <span className="sr-only">Requerido</span>}
      </Label>
      {control ? cloneElement(control, {
        id: controlId,
        "aria-required": required || control.props["aria-required"],
        "aria-describedby": error
          ? [control.props["aria-describedby"], errorId].filter(Boolean).join(" ")
          : control.props["aria-describedby"],
      }) : children}
      {error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
