# Sskin — Offline Skins for Fabric 26.2

Made by **Samirjod12** — ultra-lightweight, zero-polling offline skin loader for **Minecraft 26.2 (Fabric)**.

## Features
- **Zero-Impact Performance**: Decodes and uploads skin PNGs once to GPU `DynamicTexture`, then resolves skins in `O(1)` with zero disk I/O and zero heap allocations per frame.
- **64×32 & 64×64 Support**: Native support for modern `64×64` skins (with automatic slim/wide arm detection) and automatic conversion of legacy `64×32` skins (including Notch transparency handling and limb mirroring).
- **Mod Menu (`modmenu-20.0.0-beta.4.jar`) Settings**: Configure active skin, arm model (`Auto / Wide / Slim`), username matching, and folder options right from Mod Menu — or drag & drop `.png` skins directly onto the Sskin settings screen.
- **Add Skins via Folders**:
  - `.minecraft/config/sskin/skins/*.png`
  - `.minecraft/mods/sskin/*.png` (inside your mods folder!)
  - `.minecraft/sskin/*.png`
- **Scape Cape Mod Compatible**: Preserves `cape()` and `elytra()` textures on `PlayerSkin` at Mixin priority `950`, so custom capes from **Scape** render cleanly alongside your offline skin.

## Compiling on GitHub
1. Push the contents of this folder to a GitHub repository.
2. Open the **Actions** tab and run **Build Sskin Fabric 26.2** (or push to `main`).
3. Download the compiled `sskin-1.0.0.jar` from the workflow **Artifacts**.
