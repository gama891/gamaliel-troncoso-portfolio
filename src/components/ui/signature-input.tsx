"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useRef } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SignatureInputProps {
  canvasRef?: React.RefObject<SignatureCanvas>;
  onSignatureChange?: (data: string | null) => void;
  className?: string;
  defaultValue?: string | null;
  disabled?: boolean;
}

export function SignatureInput({
  canvasRef: externalRef,
  onSignatureChange,
  className,
  defaultValue,
  disabled = false,
}: SignatureInputProps) {
  const internalRef = useRef<SignatureCanvas>(null);
  const canvasRef = externalRef || internalRef;

  useEffect(() => {
    if (!canvasRef.current) return;

    if (defaultValue) {
      // Pequeño delay para asegurar que el canvas esté renderizado
      const timer = setTimeout(() => {
        if (canvasRef.current) {
          canvasRef.current.fromDataURL(defaultValue);
        }
      }, 100);
      return () => clearTimeout(timer);
    } else {
      // Limpiar canvas si no hay defaultValue
      canvasRef.current.clear();
    }
  }, [defaultValue, canvasRef]);

  const handleClear = () => {
    if (canvasRef.current) {
      canvasRef.current.clear();
      onSignatureChange?.(null);
    }
  };

  const handleEnd = () => {
    if (canvasRef.current && !canvasRef.current.isEmpty()) {
      const dataURL = canvasRef.current.toDataURL();
      onSignatureChange?.(dataURL);
    } else {
      onSignatureChange?.(null);
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative border rounded-md overflow-hidden bg-background">
        <SignatureCanvas
          ref={canvasRef}
          canvasProps={{
            className: "w-full h-48 touch-none",
            style: {
              cursor: disabled ? "not-allowed" : "crosshair",
              pointerEvents: disabled ? "none" : "auto",
            },
          }}
          onEnd={handleEnd}
          backgroundColor="rgb(255, 255, 255)"
          penColor="rgb(0, 0, 0)"
        />
      </div>
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={handleClear} disabled={disabled}>
          <Trash2 className="h-4 w-4 mr-2" />
          Limpiar
        </Button>
      </div>
    </div>
  );
}
