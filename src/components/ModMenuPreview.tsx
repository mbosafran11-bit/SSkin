import React from "react";
import { Download, FolderOpen, RotateCcw } from "lucide-react";
import { ModelMode, OfflineSkinEntry, SskinConfigState } from "../utils/skinProcessor";

interface ModMenuPreviewProps {
  config: SskinConfigState;
  skins: OfflineSkinEntry[];
  onChangeConfig: (next: SskinConfigState) => void;
  onResetDefaults: () => void;
  onDownloadPack: () => void;
}

interface ToggleRowProps {
  label: string;
  description: string;
  value: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, value, onToggle }) => (
  <div className="flex items-center justify-between gap-4 py-3 border-b border-white/8 last:border-b-0">
    <div className="min-w-0">
      <div className="text-sm font-medium text-slate-100">{label}</div>
      <div className="text-xs text-slate-400 mt-0.5">{description}</div>
    </div>
    <button
      type="button"
      onClick={onToggle}
      className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        value
          ? "bg-purple-600 text-white hover:bg-purple-500"
          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
      }`}
    >
      {value ? "ON" : "OFF"}
    </button>
  </div>
);

export const ModMenuPreview: React.FC<ModMenuPreviewProps> = ({
  config,
  skins,
  onChangeConfig,
  onResetDefaults,
  onDownloadPack,
}) => {
  const activeSkin = skins.find((s) => s.fileName === config.selectedSkin) ?? null;

  const setModelMode = (mode: ModelMode) => {
    onChangeConfig({ ...config, modelMode: mode });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-7 bg-[#131A26] border border-white/10 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/8">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Mod Menu Settings (modmenu-20.0.0-beta.4.jar)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Configure defaults exported to <span className="font-mono text-slate-300">config/sskin/sskin.json</span>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={onDownloadPack}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-purple-600 text-white hover:bg-purple-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download .minecraft Pack
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-4 py-3 border-b border-white/8">
            <div>
              <div className="text-sm font-medium text-slate-100">Active Offline Skin</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Pick a skin or leave empty to match by player username only.
              </div>
            </div>
            <select
              value={config.selectedSkin}
              onChange={(e) => onChangeConfig({ ...config, selectedSkin: e.target.value })}
              className="bg-[#0B0F17] border border-white/15 text-slate-100 text-xs font-mono rounded-md px-3 py-2 min-w-[190px] focus:outline-none focus:border-purple-500"
            >
              <option value="">Default Player Skin</option>
              {skins.map((skin) => (
                <option key={skin.id} value={skin.fileName}>
                  {skin.fileName} ({skin.sourceWidth}x{skin.sourceHeight})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-4 py-3 border-b border-white/8">
            <div>
              <div className="text-sm font-medium text-slate-100">Arm Model Geometry</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Auto checks pixel (54, 20) alpha for 3px Slim vs 4px Wide arms.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-white/10 rounded-md">
              {(["AUTO", "WIDE", "SLIM"] as ModelMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setModelMode(mode)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.modelMode === mode
                      ? "bg-purple-600 text-white"
                      : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {mode === "AUTO" ? "Auto" : mode === "WIDE" ? "Wide" : "Slim"}
                </button>
              ))}
            </div>
          </div>

          <ToggleRow
            label="Sskin Active"
            description="Master toggle with zero overhead when disabled."
            value={config.enabled}
            onToggle={() => onChangeConfig({ ...config, enabled: !config.enabled })}
          />
          <ToggleRow
            label="Apply Selected to Local Player"
            description="Applies the chosen skin to your own character in singleplayer and multiplayer."
            value={config.applySelectedToLocalPlayer}
            onToggle={() =>
              onChangeConfig({
                ...config,
                applySelectedToLocalPlayer: !config.applySelectedToLocalPlayer,
              })
            }
          />
          <ToggleRow
            label="Match Skins by Username"
            description="Automatically loads <username>.png when present in your skin folders."
            value={config.matchByUsername}
            onToggle={() =>
              onChangeConfig({ ...config, matchByUsername: !config.matchByUsername })
            }
          />
          <ToggleRow
            label="Preserve External Capes (Scape Compatible)"
            description="Keeps cape and elytra textures from Scape and other cape mods intact."
            value={config.preserveExternalCapes}
            onToggle={() =>
              onChangeConfig({
                ...config,
                preserveExternalCapes: !config.preserveExternalCapes,
              })
            }
          />
          <ToggleRow
            label="Scan mods/sskin Folder"
            description="Loads PNG files dropped into .minecraft/mods/sskin alongside config/sskin/skins."
            value={config.scanModsSskinFolder}
            onToggle={() =>
              onChangeConfig({
                ...config,
                scanModsSskinFolder: !config.scanModsSskinFolder,
              })
            }
          />
          <ToggleRow
            label="Apply Selected to All Players"
            description="Uses the selected offline skin as fallback for all other players."
            value={config.applySelectedToAllPlayers}
            onToggle={() =>
              onChangeConfig({
                ...config,
                applySelectedToAllPlayers: !config.applySelectedToAllPlayers,
              })
            }
          />
        </div>
      </section>

      <aside className="lg:col-span-5 space-y-6">
        <div className="bg-[#131A26] border border-white/10 rounded-lg p-6">
          <div className="flex items-center gap-4 pb-4 border-b border-white/8">
            <div className="w-12 h-12 rounded-md bg-[#0B0F17] border border-white/15 flex items-center justify-center shrink-0 overflow-hidden">
              {activeSkin ? (
                <img
                  src={activeSkin.headDataUrl}
                  alt={activeSkin.fileName}
                  className="w-10 h-10 pixelated"
                />
              ) : (
                <FolderOpen className="w-5 h-5 text-slate-500" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                {activeSkin ? activeSkin.fileName : "Default / Username Match Only"}
              </div>
              <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                {activeSkin
                  ? `${activeSkin.sourceWidth}x${activeSkin.sourceHeight} · ${
                      activeSkin.autoSlim ? "Slim" : "Wide"
                    }`
                  : "No override selected"}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="text-xs font-medium text-slate-300 mb-2">
              Generated config/sskin/sskin.json
            </div>
            <pre className="bg-[#0B0F17] border border-white/10 rounded-md p-4 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              {JSON.stringify(config, null, 2)}
            </pre>
          </div>
        </div>

        <div className="bg-[#131A26] border border-white/10 rounded-lg p-6">
          <h3 className="text-sm font-semibold text-white">Offline Skin Folders</h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Drop any <span className="font-mono text-slate-200">64x64</span> or{" "}
            <span className="font-mono text-slate-200">64x32</span> PNG file into any of these paths,
            or drag & drop directly onto the Mod Menu Sskin screen in-game:
          </p>
          <ul className="mt-3 space-y-2 text-xs font-mono text-purple-300">
            <li className="bg-[#0B0F17] border border-white/8 rounded px-3 py-2">
              .minecraft/config/sskin/skins/
            </li>
            <li className="bg-[#0B0F17] border border-white/8 rounded px-3 py-2">
              .minecraft/mods/sskin/
            </li>
            <li className="bg-[#0B0F17] border border-white/8 rounded px-3 py-2">
              .minecraft/sskin/
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
};
