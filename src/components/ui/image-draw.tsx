"use client";

import { Download, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ImageDrawProps {
  onImageChange?: (imageData: { baseImage: string | null; drawing: string | null }) => void;
  className?: string;
  defaultBaseImage?: string | null;
  defaultDrawing?: string | null;
  disabled?: boolean;
  defaultImages?: Array<{ key: string; name: string; url: string }>;
}

export function ImageDraw({
  onImageChange,
  className,
  defaultBaseImage,
  defaultDrawing,
  disabled = false,
  defaultImages = [],
}: ImageDrawProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [baseImage, setBaseImage] = useState<string | null>(defaultBaseImage || null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cargar imagen base y dibujo guardado
  useEffect(() => {
    if (defaultBaseImage) {
      setBaseImage(defaultBaseImage);
      setSelectedImage(defaultBaseImage);
    }
  }, [defaultBaseImage]);

  const loadImageAndDrawing = useCallback(() => {
    if (!canvasRef.current || !baseImage) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // Tamaño máximo para el canvas (mantener proporción)
      const maxWidth = 800;
      const maxHeight = 1000;
      let width = img.width;
      let height = img.height;

      // Escalar si es muy grande
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = width * ratio;
        height = height * ratio;
      }

      // Ajustar tamaño del canvas
      canvas.width = width;
      canvas.height = height;

      // Dibujar imagen base escalada
      ctx.drawImage(img, 0, 0, width, height);

      // Si hay un dibujo guardado, cargarlo
      if (defaultDrawing) {
        const drawingImg = new Image();
        drawingImg.onload = () => {
          ctx.drawImage(drawingImg, 0, 0, width, height);
        };
        drawingImg.src = defaultDrawing;
      }
    };
    img.onerror = () => {
      console.error("Error al cargar la imagen");
    };
    img.src = baseImage;
  }, [baseImage, defaultDrawing]);

  useEffect(() => {
    if (baseImage && canvasRef.current) {
      loadImageAndDrawing();
    }
  }, [baseImage, loadImageAndDrawing]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabled || !baseImage || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    setIsDrawing(true);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const stopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false);
      saveDrawing();
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current || !baseImage) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#ef4444"; // Rojo para marcar zonas
    ctx.lineJoin = "round";

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clearDrawing = () => {
    if (!canvasRef.current || !baseImage) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Recargar solo la imagen base
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      saveDrawing();
    };
    img.src = baseImage;
  };

  const saveDrawing = () => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const drawingData = canvas.toDataURL("image/png");
    onImageChange?.({
      baseImage: baseImage,
      drawing: drawingData,
    });
  };

  const handleImageSelect = (imageUrl: string) => {
    setBaseImage(imageUrl);
    setSelectedImage(imageUrl);
    // Limpiar dibujo al cambiar imagen base
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const img = new Image();
        img.onload = () => {
          canvas.width = img.width;
          canvas.height = img.height;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          onImageChange?.({
            baseImage: imageUrl,
            drawing: null,
          });
        };
        img.src = imageUrl;
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const imageUrl = event.target?.result as string;
      handleImageSelect(imageUrl);
    };
    reader.readAsDataURL(file);
  };

  const downloadImage = () => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const link = document.createElement("a");
    link.download = `dibujo-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Selector de imagen base */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Imagen Base</p>
        <div className="flex flex-wrap gap-2">
          {defaultImages.map((img) => (
            <Button
              key={img.key}
              type="button"
              variant={selectedImage === img.url ? "default" : "outline"}
              size="sm"
              onClick={() => handleImageSelect(img.url)}
              disabled={disabled}
            >
              {img.name}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
          >
            <Upload className="h-4 w-4 mr-2" />
            Subir Imagen
          </Button>
          <Input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
            disabled={disabled}
          />
        </div>
      </div>

      {/* Canvas de dibujo */}
      {baseImage ? (
        <div className="relative border rounded-md overflow-hidden bg-background flex justify-center">
          <canvas
            ref={canvasRef}
            onMouseDown={startDrawing}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onMouseMove={draw}
            className="max-w-full h-auto max-h-[600px] cursor-crosshair touch-none"
            style={{
              cursor: disabled ? "not-allowed" : "crosshair",
            }}
          />
        </div>
      ) : (
        <div className="border rounded-md p-12 text-center bg-muted/50">
          <p className="text-muted-foreground">
            Selecciona o sube una imagen base para comenzar a dibujar
          </p>
        </div>
      )}

      {/* Controles */}
      {baseImage && (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={downloadImage}
            disabled={disabled}
          >
            <Download className="h-4 w-4 mr-2" />
            Descargar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearDrawing}
            disabled={disabled}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Limpiar Dibujo
          </Button>
        </div>
      )}
    </div>
  );
}
