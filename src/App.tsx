import React, { useEffect, useRef, useState } from "react";
import { Download, Eye, Layers, RotateCw, ShieldCheck, Upload } from "lucide-react";
import { SkinCharacterCanvas } from "./components/SkinCharacterCanvas";
import { ModMenuPreview } from "./components/ModMenuPreview";
import { SourceExplorer } from "./components/SourceExplorer";
import {
  createBuiltInSampleSkins,
  DEFAULT_CONFIG,
  exportGitHubProjectZip,
  exportMinecraftSkinsPackZip,
  OfflineSkinEntry,
  processSkinFile,
  SskinConfigState,
} from "./utils/skinProcessor";

type ActiveTab = "workbench" | "modmenu" | "source";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("workbench");
  const [skins, setSkins] = useState<OfflineSkinEntry[]>([]);
  const [config, setConfig] = useState<SskinConfigState>(DEFAULT_CONFIG);
  const [view, setView] = useState<"front" | "back">("front");
  const [showOverlay, setShowOverlay] = useState(true);
  const [showScapeCape, setShowScapeCape] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let mounted = true;
    createBuiltInSampleSkins().then((defaults) => {
      if (!mounted) return;
      setSkins(defaults);
      if (defaults.length > 0) {
        setConfig((prev) => ({ ...prev, selectedSkin: defaults[0].fileName }));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedSkin =
    skins.find((s) => s.fileName === config.selectedSkin) ?? skins[0] ?? null;

  const effectiveSlim = selectedSkin
    ? config.modelMode === "SLIM"
      ? true
      : config.modelMode === "WIDE"
      ? false
      : selectedSkin.autoSlim
    : false;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const added: OfflineSkinEntry[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.name.toLowerCase().endsWith(".png")) {
        setErrorMsg(`Skipped ${file.name}: only .png skins are supported.`);
        continue;
      }
      try {
        const entry = await processSkinFile(file);
        added.push(entry);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load skin PNG.");
      }
    }
    if (added.length > 0) {
      setSkins((prev) => {
        const map = new Map(prev.map((s) => [s.fileName.toLowerCase(), s]));
        for (const item of added) {
          map.set(item.fileName.toLowerCase(), item);
        }
        return Array.from(map.values());
      });
      setConfig((prev) => ({ ...prev, selectedSkin: added[0].fileName }));
    }
  };

  const handleDownloadGitHubZip = async () => {
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const blob = await exportGitHubProjectZip(config, skins);
      triggerDownload(blob, "sskin-fabric-26.2-github.zip");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to build ZIP archive.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPackZip = async () => {
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const blob = await exportMinecraftSkinsPackZip(config, skins);
      triggerDownload(blob, "sskin-minecraft-pack.zip");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to package skins folder.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-white/10 bg-[#0E141F]/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("workbench");
            }}
            className="text-lg font-bold tracking-tight text-white font-display whitespace-nowrap shrink-0"
          >
            Sskin Studio
          </a>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("workbench")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "workbench"
                  ? "border-purple-500 text-white"
                  : "border-transparent text-slate-400 hover:text-slate-100"
              }`}
            >
              Skin Workbench
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("modmenu")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "modmenu"
                  ? "border-purple-500 text-white"
                  : "border-transparent text-slate-400 hover:text-slate-100"
              }`}
            >
              Mod Menu Config
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("source")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "source"
                  ? "border-purple-500 text-white"
                  : "border-transparent text-slate-400 hover:text-slate-100"
              }`}
            >
              Source & GitHub
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadGitHubZip}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-purple-600 rounded-md hover:bg-purple-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? "Packaging..." : "Download GitHub ZIP"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1320px] w-full mx-auto px-6 py-8 flex-1 space-y-8">
        {/* Hero Summary Strip */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-white/8">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-lg overflow-hidden border border-white/15 bg-[#131A26] shrink-0">
              <img
                src="/assets/aistudio/SSkin_MOD_Minecraft_Logo_e6b7862a.png"
                alt="Sskin Mod Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white font-display tracking-tight">
                Sskin — Fabric 26.2 Offline Skin Engine
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1.5 font-mono">
                <span>Made by Samirjod12</span>
                <span aria-hidden="true">·</span>
                <span>Minecraft 26.2</span>
                <span aria-hidden="true">·</span>
                <span>Fabric Loader 0.19.3+</span>
                <span aria-hidden="true">·</span>
                <span>ModMenu 20.0.0-beta.4</span>
                <span aria-hidden="true">·</span>
                <span>64x32 & 64x64</span>
                <span aria-hidden="true">·</span>
                <span className="text-purple-300">Scape Cape Compatible</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPackZip}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#131A26] border border-white/15 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Skins Pack (.zip)
            </button>
          </div>
        </section>

        {errorMsg && (
          <div className="bg-red-950/50 border border-red-500/40 text-red-200 px-4 py-3 rounded-md text-xs flex items-center justify-between gap-4">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-300 hover:text-white font-medium cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === "workbench" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar: Offline Skin Library */}
            <aside className="lg:col-span-4 bg-[#131A26] border border-white/10 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white">Offline Skin Library</h2>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-purple-600 text-white hover:bg-purple-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Add PNG Skin
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,image/png"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFiles(e.target.files)}
                />
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border border-dashed rounded-md px-4 py-5 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? "border-purple-400 bg-purple-500/10"
                    : "border-white/15 bg-[#0B0F17] hover:border-purple-500/60"
                }`}
              >
                <p className="text-xs font-medium text-slate-200">
                  Drop 64x64 or 64x32 PNG skins here
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Auto-upgrades legacy 64x32 skins and detects Slim vs Wide arms
                </p>
              </div>

              <div className="space-y-1.5">
                {skins.map((skin) => {
                  const active = selectedSkin?.id === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => setConfig({ ...config, selectedSkin: skin.fileName })}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-purple-600/15 border-purple-500/70"
                          : "bg-[#0B0F17] border-white/8 hover:border-white/20"
                      }`}
                    >
                      <img
                        src={skin.headDataUrl}
                        alt={skin.fileName}
                        className="w-8 h-8 pixelated rounded-sm border border-white/15 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-white truncate">
                          {skin.fileName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-0.5">
                          {skin.sourceWidth}x{skin.sourceHeight}
                          {skin.isLegacy64x32 ? " -> 64x64" : ""} ·{" "}
                          {skin.autoSlim ? "Slim" : "Wide"}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Workspace: Live Character & Texture Pipeline */}
            <section className="lg:col-span-8 space-y-6">
              <div className="bg-[#131A26] border border-white/10 rounded-lg p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/8">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Character & Scape Cape Preview
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                      {selectedSkin
                        ? `${selectedSkin.fileName} · ${
                            effectiveSlim ? "Slim (3px)" : "Wide (4px)"
                          } · Priority 950`
                        : "Loading sample skins..."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setView((v) => (v === "front" ? "back" : "front"))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#0B0F17] border border-white/15 text-slate-200 hover:border-white/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      {view === "front" ? "Show Back" : "Show Front"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowOverlay((o) => !o)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        showOverlay
                          ? "bg-purple-600/20 border-purple-500/60 text-purple-200"
                          : "bg-[#0B0F17] border-white/15 text-slate-400"
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Outer Layer
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowScapeCape((c) => !c)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        showScapeCape
                          ? "bg-purple-600/20 border-purple-500/60 text-purple-200"
                          : "bg-[#0B0F17] border-white/15 text-slate-400"
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Scape Cape
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-6 items-center">
                  <div className="md:col-span-6 bg-[#0B0F17] border border-white/8 rounded-md py-6">
                    {selectedSkin && (
                      <SkinCharacterCanvas
                        normalizedDataUrl={selectedSkin.normalizedDataUrl}
                        slim={effectiveSlim}
                        view={view}
                        showOverlay={showOverlay}
                        showScapeCape={showScapeCape}
                      />
                    )}
                  </div>

                  <div className="md:col-span-6 space-y-4">
                    <div>
                      <div className="text-xs font-medium text-slate-300 mb-2 flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-purple-400" />
                        Texture Pipeline Output
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#0B0F17] border border-white/8 rounded-md p-3">
                          <div className="text-[11px] font-mono text-slate-400 mb-2">
                            Source ({selectedSkin?.sourceWidth ?? 64}x
                            {selectedSkin?.sourceHeight ?? 64})
                          </div>
                          {selectedSkin && (
                            <img
                              src={selectedSkin.sourceDataUrl}
                              alt="Source PNG"
                              className="w-full max-w-[128px] pixelated border border-white/10"
                            />
                          )}
                        </div>
                        <div className="bg-[#0B0F17] border border-white/8 rounded-md p-3">
                          <div className="text-[11px] font-mono text-purple-300 mb-2">
                            GPU Texture (64x64)
                          </div>
                          {selectedSkin && (
                            <img
                              src={selectedSkin.normalizedDataUrl}
                              alt="Normalized 64x64 texture"
                              className="w-full max-w-[128px] pixelated border border-purple-500/30"
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-white/8 pt-4 grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <div className="text-slate-400">Runtime Render Impact</div>
                        <div className="text-slate-100 font-semibold mt-0.5">
                          0 Allocations / Frame
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Cape Preservation</div>
                        <div className="text-slate-100 font-semibold mt-0.5">
                          {config.preserveExternalCapes ? "Scape Enabled" : "Disabled"}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Primary Skin Path</div>
                        <div className="text-slate-200 font-mono text-[11px] mt-0.5 truncate">
                          config/sskin/skins/
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Mods Skin Path</div>
                        <div className="text-slate-200 font-mono text-[11px] mt-0.5 truncate">
                          mods/sskin/
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === "modmenu" && (
          <ModMenuPreview
            config={config}
            skins={skins}
            onChangeConfig={setConfig}
            onResetDefaults={() => setConfig(DEFAULT_CONFIG)}
            onDownloadPack={handleDownloadPackZip}
          />
        )}

        {activeTab === "source" && (
          <SourceExplorer
            onDownloadGitHubZip={handleDownloadGitHubZip}
            isExporting={isExporting}
          />
        )}
      </main>
    </div>
  );
}
