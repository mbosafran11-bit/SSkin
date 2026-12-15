package com.sskin.skin;

import com.mojang.blaze3d.platform.NativeImage;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;

public final class SkinImageProcessor {
	private SkinImageProcessor() {
	}

	public record ProcessedSkin(
			NativeImage skinImage,
			NativeImage headPreviewImage,
			int sourceWidth,
			int sourceHeight,
			boolean autoSlim
	) {
	}

	public static ProcessedSkin loadAndNormalize(Path pngPath) throws IOException {
		NativeImage raw;
		try (InputStream stream = Files.newInputStream(pngPath)) {
			raw = NativeImage.read(stream);
		}

		int width = raw.getWidth();
		int height = raw.getHeight();

		boolean isModern = width >= 64 && width == height && (width % 64 == 0);
		boolean isLegacy = width >= 64 && width == height * 2 && (width % 64 == 0);

		if (!isModern && !isLegacy) {
			raw.close();
			throw new IOException("Unsupported skin dimensions: " + width + "x" + height + " (expected 64x64 or 64x32)");
		}

		NativeImage normalized;
		boolean slim;
		if (isLegacy) {
			normalized = upgradeLegacySkin(raw);
			raw.close();
			slim = false;
		} else {
			normalized = raw;
			slim = detectSlimArms(normalized);
		}

		NativeImage headPreview = buildHeadPreview(normalized);
		return new ProcessedSkin(normalized, headPreview, width, height, slim);
	}

	private static NativeImage upgradeLegacySkin(NativeImage legacy) {
		int width = legacy.getWidth();
		int scale = width / 64;
		NativeImage out = new NativeImage(width, width, true);

		// Copy top 64x32 block directly
		copyRect(legacy, out, 0, 0, 0, 0, 64 * scale, 32 * scale, false);

		// Mirror Right Leg -> Left Leg (64x64 lower half)
		copyRect(legacy, out, 4 * scale, 16 * scale, 20 * scale, 48 * scale, 4 * scale, 4 * scale, true);
		copyRect(legacy, out, 8 * scale, 16 * scale, 24 * scale, 48 * scale, 4 * scale, 4 * scale, true);
		copyRect(legacy, out, 0, 20 * scale, 24 * scale, 52 * scale, 4 * scale, 12 * scale, true);
		copyRect(legacy, out, 4 * scale, 20 * scale, 20 * scale, 52 * scale, 4 * scale, 12 * scale, true);
		copyRect(legacy, out, 8 * scale, 20 * scale, 16 * scale, 52 * scale, 4 * scale, 12 * scale, true);
		copyRect(legacy, out, 12 * scale, 20 * scale, 28 * scale, 52 * scale, 4 * scale, 12 * scale, true);

		// Mirror Right Arm -> Left Arm (64x64 lower half)
		copyRect(legacy, out, 44 * scale, 16 * scale, 36 * scale, 48 * scale, 4 * scale, 4 * scale, true);
		copyRect(legacy, out, 48 * scale, 16 * scale, 40 * scale, 48 * scale, 4 * scale, 4 * scale, true);
		copyRect(legacy, out, 40 * scale, 20 * scale, 40 * scale, 52 * scale, 4 * scale, 12 * scale, true);
		copyRect(legacy, out, 44 * scale, 20 * scale, 36 * scale, 52 * scale, 4 * scale, 12 * scale, true);
		copyRect(legacy, out, 48 * scale, 20 * scale, 32 * scale, 52 * scale, 4 * scale, 12 * scale, true);
		copyRect(legacy, out, 52 * scale, 20 * scale, 44 * scale, 52 * scale, 4 * scale, 12 * scale, true);

		// Enforce Mojang legacy opacity & Notch transparency hack on base/hat regions
		setAreaOpaque(out, 0, 0, 32 * scale, 16 * scale);
		doNotchTransparencyHack(out, 32 * scale, 0, 64 * scale, 16 * scale);
		setAreaOpaque(out, 0, 16 * scale, 64 * scale, 32 * scale);
		setAreaOpaque(out, 16 * scale, 48 * scale, 48 * scale, 64 * scale);

		return out;
	}

	private static void copyRect(NativeImage src, NativeImage dst, int srcX, int srcY, int dstX, int dstY, int w, int h, boolean flipX) {
		for (int y = 0; y < h; y++) {
			for (int x = 0; x < w; x++) {
				int targetX = flipX ? (dstX + w - 1 - x) : (dstX + x);
				int pixel = src.getPixel(srcX + x, srcY + y);
				dst.setPixel(targetX, dstY + y, pixel);
			}
		}
	}

	private static void setAreaOpaque(NativeImage img, int x0, int y0, int x1, int y1) {
		for (int y = y0; y < y1; y++) {
			for (int x = x0; x < x1; x++) {
				int argb = img.getPixel(x, y);
				img.setPixel(x, y, argb | 0xFF000000);
			}
		}
	}

	private static void doNotchTransparencyHack(NativeImage img, int x0, int y0, int x1, int y1) {
		for (int y = y0; y < y1; y++) {
			for (int x = x0; x < x1; x++) {
				int alpha = (img.getPixel(x, y) >>> 24) & 0xFF;
				if (alpha < 128) {
					return;
				}
			}
		}
		for (int y = y0; y < y1; y++) {
			for (int x = x0; x < x1; x++) {
				int argb = img.getPixel(x, y);
				img.setPixel(x, y, argb & 0x00FFFFFF);
			}
		}
	}

	private static boolean detectSlimArms(NativeImage img) {
		int scale = img.getWidth() / 64;
		int checkX = 54 * scale;
		int checkY = 20 * scale;
		if (checkX >= img.getWidth() || checkY >= img.getHeight()) {
			return false;
		}
		int alpha = (img.getPixel(checkX, checkY) >>> 24) & 0xFF;
		return alpha == 0;
	}

	private static NativeImage buildHeadPreview(NativeImage skin) {
		int scale = skin.getWidth() / 64;
		NativeImage head = new NativeImage(8, 8, true);
		for (int y = 0; y < 8; y++) {
			for (int x = 0; x < 8; x++) {
				int sx = (8 + x) * scale;
				int sy = (8 + y) * scale;
				int base = skin.getPixel(sx, sy) | 0xFF000000;

				int hx = (40 + x) * scale;
				int hy = (8 + y) * scale;
				int overlay = skin.getPixel(hx, hy);
				int oa = (overlay >>> 24) & 0xFF;

				if (oa == 0) {
					head.setPixel(x, y, base);
				} else if (oa == 255) {
					head.setPixel(x, y, overlay);
				} else {
					head.setPixel(x, y, blendArgb(base, overlay, oa));
				}
			}
		}
		return head;
	}

	private static int blendArgb(int base, int top, int alpha) {
		int inv = 255 - alpha;
		int r = (((base >>> 16) & 0xFF) * inv + ((top >>> 16) & 0xFF) * alpha) / 255;
		int g = (((base >>> 8) & 0xFF) * inv + ((top >>> 8) & 0xFF) * alpha) / 255;
		int b = ((base & 0xFF) * inv + (top & 0xFF) * alpha) / 255;
		return 0xFF000000 | (r << 16) | (g << 8) | b;
	}
}
