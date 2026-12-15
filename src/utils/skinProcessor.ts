import JSZip from "jszip";
import { MOD_TEXT_FILES } from "../data/modFiles";

export type ModelMode = "AUTO" | "WIDE" | "SLIM";

export interface SskinConfigState {
  enabled: boolean;
  selectedSkin: string;
  modelMode: ModelMode;
  applySelectedToLocalPlayer: boolean;
  matchByUsername: boolean;
  applySelectedToAllPlayers: boolean;
  preserveExternalCapes: boolean;
  scanModsSskinFolder: boolean;
}

export interface OfflineSkinEntry {
  id: string;
  fileName: string;
  sourceWidth: number;
  sourceHeight: number;
  isLegacy64x32: boolean;
  autoSlim: boolean;
  sourceDataUrl: string;
  normalizedDataUrl: string;
  headDataUrl: string;
  pngBytes: Uint8Array;
}

export const DEFAULT_CONFIG: SskinConfigState = {
  enabled: true,
  selectedSkin: "sskin_knight.png",
  modelMode: "AUTO",
  applySelectedToLocalPlayer: true,
  matchByUsername: true,
  applySelectedToAllPlayers: false,
  preserveExternalCapes: true,
  scanModsSskinFolder: true,
};

function copyRect(
  src: ImageData,
  dst: ImageData,
  srcX: number,
  srcY: number,
  dstX: number,
  dstY: number,
  w: number,
  h: number,
  flipX: boolean
) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const targetX = flipX ? dstX + w - 1 - x : dstX + x;
      const si = ((srcY + y) * src.width + (srcX + x)) * 4;
      const di = ((dstY + y) * dst.width + targetX) * 4;
      dst.data[di] = src.data[si];
      dst.data[di + 1] = src.data[si + 1];
      dst.data[di + 2] = src.data[si + 2];
      dst.data[di + 3] = src.data[si + 3];
    }
  }
}

function setAreaOpaque(img: ImageData, x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * img.width + x) * 4;
      img.data[idx + 3] = 255;
    }
  }
}

function doNotchTransparencyHack(img: ImageData, x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * img.width + x) * 4;
      if (img.data[idx + 3] < 128) {
        return;
      }
    }
  }
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * img.width + x) * 4;
      img.data[idx + 3] = 0;
    }
  }
}

function upgradeLegacy64x32(legacy: ImageData): ImageData {
  const width = legacy.width;
  const scale = width / 64;
  const out = new ImageData(width, width);

  copyRect(legacy, out, 0, 0, 0, 0, 64 * scale, 32 * scale, false);

  // Right Leg -> Left Leg
  copyRect(legacy, out, 4 * scale, 16 * scale, 20 * scale, 48 * scale, 4 * scale, 4 * scale, true);
  copyRect(legacy, out, 8 * scale, 16 * scale, 24 * scale, 48 * scale, 4 * scale, 4 * scale, true);
  copyRect(legacy, out, 0, 20 * scale, 24 * scale, 52 * scale, 4 * scale, 12 * scale, true);
  copyRect(legacy, out, 4 * scale, 20 * scale, 20 * scale, 52 * scale, 4 * scale, 12 * scale, true);
  copyRect(legacy, out, 8 * scale, 20 * scale, 16 * scale, 52 * scale, 4 * scale, 12 * scale, true);
  copyRect(legacy, out, 12 * scale, 20 * scale, 28 * scale, 52 * scale, 4 * scale, 12 * scale, true);

  // Right Arm -> Left Arm
  copyRect(legacy, out, 44 * scale, 16 * scale, 36 * scale, 48 * scale, 4 * scale, 4 * scale, true);
  copyRect(legacy, out, 48 * scale, 16 * scale, 40 * scale, 48 * scale, 4 * scale, 4 * scale, true);
  copyRect(legacy, out, 40 * scale, 20 * scale, 40 * scale, 52 * scale, 4 * scale, 12 * scale, true);
  copyRect(legacy, out, 44 * scale, 20 * scale, 36 * scale, 52 * scale, 4 * scale, 12 * scale, true);
  copyRect(legacy, out, 48 * scale, 20 * scale, 32 * scale, 52 * scale, 4 * scale, 12 * scale, true);
  copyRect(legacy, out, 52 * scale, 20 * scale, 44 * scale, 52 * scale, 4 * scale, 12 * scale, true);

  setAreaOpaque(out, 0, 0, 32 * scale, 16 * scale);
  doNotchTransparencyHack(out, 32 * scale, 0, 64 * scale, 16 * scale);
  setAreaOpaque(out, 0, 16 * scale, 64 * scale, 32 * scale);
  setAreaOpaque(out, 16 * scale, 48 * scale, 48 * scale, 64 * scale);

  return out;
}

function buildHeadDataUrl(normalizedCanvas: HTMLCanvasElement): string {
  const scale = normalizedCanvas.width / 64;
  const head = document.createElement("canvas");
  head.width = 8;
  head.height = 8;
  const ctx = head.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(normalizedCanvas, 8 * scale, 8 * scale, 8 * scale, 8 * scale, 0, 0, 8, 8);
  ctx.drawImage(normalizedCanvas, 40 * scale, 8 * scale, 8 * scale, 8 * scale, 0, 0, 8, 8);
  return head.toDataURL("image/png");
}

export async function processSkinFile(file: File): Promise<OfflineSkinEntry> {
  const buffer = await file.arrayBuffer();
  const pngBytes = new Uint8Array(buffer);
  const blobUrl = URL.createObjectURL(new Blob([pngBytes], { type: "image/png" }));

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to decode ${file.name} as PNG.`));
      el.src = blobUrl;
    });

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const isModern = w >= 64 && w === h && w % 64 === 0;
    const isLegacy = w >= 64 && w === h * 2 && w % 64 === 0;

    if (!isModern && !isLegacy) {
      throw new Error(`Invalid dimensions ${w}x${h}. Sskin expects 64x64 or 64x32 PNG skins.`);
    }

    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = w;
    srcCanvas.height = h;
    const srcCtx = srcCanvas.getContext("2d")!;
    srcCtx.drawImage(img, 0, 0);
    const sourceDataUrl = srcCanvas.toDataURL("image/png");

    const normCanvas = document.createElement("canvas");
    normCanvas.width = w;
    normCanvas.height = w;
    const normCtx = normCanvas.getContext("2d")!;

    let autoSlim = false;
    if (isLegacy) {
      const legacyData = srcCtx.getImageData(0, 0, w, h);
      const upgraded = upgradeLegacy64x32(legacyData);
      normCtx.putImageData(upgraded, 0, 0);
    } else {
      normCtx.drawImage(img, 0, 0);
      const scale = w / 64;
      const check = normCtx.getImageData(54 * scale, 20 * scale, 1, 1).data;
      autoSlim = check[3] === 0;
    }

    const normalizedDataUrl = normCanvas.toDataURL("image/png");
    const headDataUrl = buildHeadDataUrl(normCanvas);

    return {
      id: `${file.name.toLowerCase()}_${Date.now()}`,
      fileName: file.name,
      sourceWidth: w,
      sourceHeight: h,
      isLegacy64x32: isLegacy,
      autoSlim,
      sourceDataUrl,
      normalizedDataUrl,
      headDataUrl,
      pngBytes,
    };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

async function canvasToSkinEntry(
  canvas: HTMLCanvasElement,
  fileName: string
): Promise<OfflineSkinEntry> {
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/png")
  );
  const file = new File([blob], fileName, { type: "image/png" });
  return processSkinFile(file);
}

export async function createBuiltInSampleSkins(): Promise<OfflineSkinEntry[]> {
  // 1. 64x64 Modern Slim Violet Knight (Sskin signature)
  const c64 = document.createElement("canvas");
  c64.width = 64;
  c64.height = 64;
  const g = c64.getContext("2d")!;
  g.clearRect(0, 0, 64, 64);

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };

  // Head base (skin tone + dark hair)
  fill(0, 0, 32, 16, "#1e1b2e");
  fill(8, 8, 8, 8, "#f2c6a0"); // Face
  fill(8, 8, 8, 2, "#171426"); // Hair fringe
  fill(9, 11, 2, 1, "#7c3aed"); // Left eye
  fill(13, 11, 2, 1, "#7c3aed"); // Right eye
  fill(11, 13, 2, 1, "#d99b78");
  // Hat hair layer
  fill(40, 8, 8, 2, "#2e1065");
  fill(40, 10, 1, 2, "#2e1065");
  fill(47, 10, 1, 2, "#2e1065");

  // Torso (dark obsidian hoodie with violet core)
  fill(16, 16, 24, 16, "#18181b");
  fill(20, 20, 8, 12, "#27272a"); // Front
  fill(22, 22, 4, 4, "#9333ea"); // Violet emblem
  fill(32, 20, 8, 12, "#1f1f23"); // Back
  fill(34, 23, 4, 4, "#a855f7"); // Back creeper/emblem mark

  // Slim Right Arm (3px wide front/back)
  fill(40, 16, 14, 16, "#27272a");
  fill(44, 20, 3, 12, "#3f3f46");
  fill(44, 29, 3, 3, "#f2c6a0"); // Hand
  fill(44, 27, 3, 2, "#a855f7"); // Cuff
  // Slim Left Arm
  fill(32, 48, 14, 16, "#27272a");
  fill(36, 52, 3, 12, "#3f3f46");
  fill(36, 61, 3, 3, "#f2c6a0");
  fill(36, 59, 3, 2, "#a855f7");

  // Right Leg & Left Leg
  fill(0, 16, 16, 16, "#1e293b");
  fill(4, 20, 4, 12, "#0f172a");
  fill(4, 30, 4, 2, "#581c87"); // Boots
  fill(16, 48, 16, 16, "#1e293b");
  fill(20, 52, 4, 12, "#0f172a");
  fill(20, 62, 4, 2, "#581c87");

  // 2. 64x32 Classic Legacy Explorer (tests 64x32 -> 64x64 auto-mirroring!)
  const c32 = document.createElement("canvas");
  c32.width = 64;
  c32.height = 32;
  const l = c32.getContext("2d")!;
  const lfill = (x: number, y: number, w: number, h: number, color: string) => {
    l.fillStyle = color;
    l.fillRect(x, y, w, h);
  };
  lfill(0, 0, 32, 16, "#4a2c18");
  lfill(8, 8, 8, 8, "#e5b88f");
  lfill(8, 8, 8, 2, "#4a2c18");
  lfill(9, 11, 2, 1, "#2563eb");
  lfill(13, 11, 2, 1, "#2563eb");
  lfill(11, 13, 2, 1, "#b47b56");
  lfill(16, 16, 24, 16, "#0ea5e9"); // Classic cyan tunic
  lfill(20, 20, 8, 12, "#0284c7");
  lfill(20, 20, 2, 2, "#e5b88f"); // Collar
  lfill(26, 20, 2, 2, "#e5b88f");
  lfill(0, 16, 16, 16, "#312e81"); // Classic indigo pants
  lfill(4, 20, 4, 12, "#3730a3");
  lfill(4, 30, 4, 2, "#57534e");
  lfill(40, 16, 16, 16, "#0284c7"); // Classic wide 4px sleeve
  lfill(44, 20, 4, 6, "#0ea5e9");
  lfill(44, 26, 4, 6, "#e5b88f");

  const knight = await canvasToSkinEntry(c64, "sskin_knight.png");
  const legacy = await canvasToSkinEntry(c32, "classic_64x32.png");
  return [knight, legacy];
}

export async function exportGitHubProjectZip(
  config: SskinConfigState,
  customSkins: OfflineSkinEntry[]
): Promise<Blob> {
  const zip = new JSZip();

  for (const file of MOD_TEXT_FILES) {
    if (file.executable) {
      zip.file(file.path, file.content, { unixPermissions: "755" });
    } else {
      zip.file(file.path, file.content);
    }
  }

  // Include binary gradle-wrapper.jar
  const wrapperResp = await fetch("/mod-assets/gradle-wrapper.jar");
  if (wrapperResp.ok) {
    const wrapperBuf = await wrapperResp.arrayBuffer();
    zip.file("gradle/wrapper/gradle-wrapper.jar", wrapperBuf);
  }

  // Include official Sskin icon.png
  const iconResp = await fetch("/sskin-logo.png");
  if (iconResp.ok) {
    const iconBuf = await iconResp.arrayBuffer();
    zip.file("src/main/resources/assets/sskin/icon.png", iconBuf);
  }

  // Optionally include user's preconfigured offline skins + config in run/ for quick local testing
  zip.file("run/config/sskin/sskin.json", JSON.stringify(config, null, 2));
  for (const skin of customSkins) {
    zip.file(`run/config/sskin/skins/${skin.fileName}`, skin.pngBytes);
  }

  return zip.generateAsync({ type: "blob", platform: "UNIX" });
}

export async function exportMinecraftSkinsPackZip(
  config: SskinConfigState,
  skins: OfflineSkinEntry[]
): Promise<Blob> {
  const zip = new JSZip();
  zip.file("config/sskin/sskin.json", JSON.stringify(config, null, 2));
  for (const skin of skins) {
    zip.file(`config/sskin/skins/${skin.fileName}`, skin.pngBytes);
    if (config.scanModsSskinFolder) {
      zip.file(`mods/sskin/${skin.fileName}`, skin.pngBytes);
    }
  }
  return zip.generateAsync({ type: "blob" });
}
