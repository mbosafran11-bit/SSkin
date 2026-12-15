import React, { useEffect, useRef } from "react";

interface SkinCharacterCanvasProps {
  normalizedDataUrl: string;
  slim: boolean;
  view: "front" | "back";
  showOverlay: boolean;
  showScapeCape: boolean;
}

export const SkinCharacterCanvas: React.FC<SkinCharacterCanvasProps> = ({
  normalizedDataUrl,
  slim,
  view,
  showOverlay,
  showScapeCape,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !normalizedDataUrl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const s = img.naturalWidth / 64;
      const px = 8; // 8 screen pixels per Minecraft texture pixel -> crisp 256x288 viewport
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      // Subtle floor shadow
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(68, 266, 120, 10);

      const cx = 128; // Center X (16px wide character = 128px)
      const topY = 18;
      const armW = slim ? 3 : 4;

      const blit = (
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        dx: number,
        dy: number,
        dw: number,
        dh: number
      ) => {
        ctx.drawImage(
          img,
          sx * s,
          sy * s,
          sw * s,
          sh * s,
          dx,
          dy,
          dw * px,
          dh * px
        );
      };

      const drawCape = () => {
        if (!showScapeCape) return;
        const capeX = cx - 5 * px;
        const capeY = topY + 8 * px;
        const capeW = 10 * px;
        const capeH = 16 * px;

        // Scape-style dark violet & obsidian gradient cape
        const grad = ctx.createLinearGradient(capeX, capeY, capeX, capeY + capeH);
        grad.addColorStop(0, "#4c1d95");
        grad.addColorStop(0.5, "#6d28d9");
        grad.addColorStop(1, "#1e1b4b");
        ctx.fillStyle = grad;
        ctx.fillRect(capeX, capeY, capeW, capeH);

        // Crisp inner cape border & geometric emblem
        ctx.strokeStyle = "#a855f7";
        ctx.lineWidth = 2;
        ctx.strokeRect(capeX + 3, capeY + 3, capeW - 6, capeH - 6);

        ctx.fillStyle = "#e9d5ff";
        ctx.fillRect(cx - 2 * px, capeY + 4 * px, 4 * px, px);
        ctx.fillRect(cx - px, capeY + 5 * px, 2 * px, 4 * px);
        ctx.fillRect(cx - 2 * px, capeY + 9 * px, 4 * px, px);
      };

      if (view === "front") {
        // Peek Scape cape subtly behind legs/torso if enabled
        if (showScapeCape) {
          ctx.fillStyle = "#4c1d95";
          ctx.fillRect(cx - 5 * px, topY + 9 * px, px, 15 * px);
          ctx.fillRect(cx + 4 * px, topY + 9 * px, px, 15 * px);
        }

        // Head
        blit(8, 8, 8, 8, cx - 4 * px, topY, 8, 8);
        if (showOverlay) {
          blit(40, 8, 8, 8, cx - 4 * px - 2, topY - 2, 8.5, 8.5);
        }

        // Torso
        blit(20, 20, 8, 12, cx - 4 * px, topY + 8 * px, 8, 12);
        if (showOverlay) {
          blit(20, 36, 8, 12, cx - 4 * px, topY + 8 * px, 8, 12);
        }

        // Right Arm (viewer's left)
        blit(44, 20, armW, 12, cx - (4 + armW) * px, topY + 8 * px, armW, 12);
        if (showOverlay) {
          blit(44, 36, armW, 12, cx - (4 + armW) * px, topY + 8 * px, armW, 12);
        }

        // Left Arm (viewer's right)
        blit(36, 52, armW, 12, cx + 4 * px, topY + 8 * px, armW, 12);
        if (showOverlay) {
          blit(52, 52, armW, 12, cx + 4 * px, topY + 8 * px, armW, 12);
        }

        // Right Leg (viewer's left)
        blit(4, 20, 4, 12, cx - 4 * px, topY + 20 * px, 4, 12);
        if (showOverlay) {
          blit(4, 36, 4, 12, cx - 4 * px, topY + 20 * px, 4, 12);
        }

        // Left Leg (viewer's right)
        blit(20, 52, 4, 12, cx, topY + 20 * px, 4, 12);
        if (showOverlay) {
          blit(4, 52, 4, 12, cx, topY + 20 * px, 4, 12);
        }
      } else {
        // Back View: Head back + Torso back + Limbs back + Scape Cape rendered on top of back!
        blit(24, 8, 8, 8, cx - 4 * px, topY, 8, 8);
        if (showOverlay) {
          blit(56, 8, 8, 8, cx - 4 * px - 2, topY - 2, 8.5, 8.5);
        }

        blit(32, 20, 8, 12, cx - 4 * px, topY + 8 * px, 8, 12);
        if (showOverlay) {
          blit(32, 36, 8, 12, cx - 4 * px, topY + 8 * px, 8, 12);
        }

        // Left Arm (viewer's left on back view)
        blit(44 + armW + 4, 52, armW, 12, cx - (4 + armW) * px, topY + 8 * px, armW, 12);
        if (showOverlay) {
          blit(60 - armW, 52, armW, 12, cx - (4 + armW) * px, topY + 8 * px, armW, 12);
        }

        // Right Arm (viewer's right on back view)
        blit(44 + armW + 4, 20, armW, 12, cx + 4 * px, topY + 8 * px, armW, 12);
        if (showOverlay) {
          blit(44 + armW + 4, 36, armW, 12, cx + 4 * px, topY + 8 * px, armW, 12);
        }

        // Left & Right Legs back
        blit(28, 52, 4, 12, cx - 4 * px, topY + 20 * px, 4, 12);
        blit(12, 20, 4, 12, cx, topY + 20 * px, 4, 12);

        // Render Scape Cape over the back torso cleanly
        drawCape();
      }
    };
    img.src = normalizedDataUrl;
  }, [normalizedDataUrl, slim, view, showOverlay, showScapeCape]);

  return (
    <canvas
      ref={canvasRef}
      width={256}
      height={284}
      className="pixelated mx-auto block"
      aria-label="Minecraft offline skin character preview"
    />
  );
};
