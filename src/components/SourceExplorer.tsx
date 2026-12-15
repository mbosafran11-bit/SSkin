import React, { useMemo, useState } from "react";
import { Check, Copy, Download, FileCode2 } from "lucide-react";
import { MOD_TEXT_FILES } from "../data/modFiles";

interface SourceExplorerProps {
  onDownloadGitHubZip: () => void;
  isExporting: boolean;
}

export const SourceExplorer: React.FC<SourceExplorerProps> = ({
  onDownloadGitHubZip,
  isExporting,
}) => {
  const [selectedPath, setSelectedPath] = useState<string>(
    "src/client/java/com/sskin/skin/OfflineSkinManager.java"
  );
  const [copied, setCopied] = useState(false);

  const selectedFile = useMemo(
    () => MOD_TEXT_FILES.find((f) => f.path === selectedPath) ?? MOD_TEXT_FILES[0],
    [selectedPath]
  );

  const handleCopy = async () => {
    if (!selectedFile) return;
    await navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#131A26] border border-white/10 rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">
            GitHub Actions Compile Ready (Minecraft 26.2 + Java 25)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Includes Gradle 9.8.2 wrapper, unobfuscated Fabric Loom 1.19-SNAPSHOT, Mod Menu
            20.0.0-beta.4 support, and <span className="font-mono text-slate-200">.github/workflows/build.yml</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadGitHubZip}
          disabled={isExporting}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-purple-600 text-white hover:bg-purple-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {isExporting ? "Packaging ZIP..." : "Download GitHub Project (.zip)"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <aside className="lg:col-span-4 bg-[#131A26] border border-white/10 rounded-lg p-4 overflow-y-auto max-h-[620px]">
          <div className="text-xs font-semibold text-slate-300 px-2 pb-3 border-b border-white/8">
            Project Files ({MOD_TEXT_FILES.length + 2})
          </div>
          <div className="mt-2 space-y-0.5">
            {MOD_TEXT_FILES.map((file) => {
              const active = file.path === selectedPath;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left flex items-center gap-2 px-2.5 py-2 rounded text-xs font-mono transition-colors cursor-pointer ${
                    active
                      ? "bg-purple-600/20 text-purple-200"
                      : "text-slate-400 hover:text-slate-100 hover:bg-white/5"
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{file.path}</span>
                </button>
              );
            })}
            <div className="px-2.5 py-2 text-xs font-mono text-slate-500 truncate">
              gradle/wrapper/gradle-wrapper.jar (binary)
            </div>
            <div className="px-2.5 py-2 text-xs font-mono text-slate-500 truncate">
              src/main/resources/assets/sskin/icon.png (logo)
            </div>
          </div>
        </aside>

        <section className="lg:col-span-8 bg-[#131A26] border border-white/10 rounded-lg flex flex-col overflow-hidden max-h-[620px]">
          <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-white/8 bg-[#0E141F]">
            <span className="text-xs font-mono text-slate-200 truncate">
              {selectedFile?.path}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy File"}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-300 overflow-auto flex-1 leading-relaxed">
            {selectedFile?.content}
          </pre>
        </section>
      </div>
    </div>
  );
};
