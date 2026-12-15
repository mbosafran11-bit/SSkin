package com.sskin.skin;

import com.mojang.authlib.GameProfile;
import com.sskin.config.SskinConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.client.renderer.texture.TextureManager;
import net.minecraft.core.ClientAsset;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.PlayerModelType;
import net.minecraft.world.entity.player.PlayerSkin;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Stream;

public final class OfflineSkinManager {
	private static final Logger LOGGER = LoggerFactory.getLogger("sskin");
	private static final String MOD_ID = "sskin";

	private static final Map<String, LoadedSkin> SKINS_BY_FILE = new ConcurrentHashMap<>();
	private static final Map<String, LoadedSkin> SKINS_BY_USERNAME = new ConcurrentHashMap<>();
	private static volatile List<LoadedSkin> ORDERED_SKINS = Collections.emptyList();
	private static volatile @Nullable LoadedSkin SELECTED_SKIN = null;
	private static volatile boolean texturesReady = false;
	private static int generationCounter = 0;

	private OfflineSkinManager() {
	}

	public static final class LoadedSkin {
		public final String fileName;
		public final String stemLower;
		public final Path sourcePath;
		public final int sourceWidth;
		public final int sourceHeight;
		public final boolean autoSlim;
		public final Identifier skinTextureId;
		public final Identifier headTextureId;
		public final ClientAsset.ResourceTexture bodyAsset;
		private final DynamicTexture skinTexture;
		private final DynamicTexture headTexture;

		// Single-slot zero-allocation PlayerSkin cache for hot rendering path
		private volatile ClientAsset.@Nullable Texture lastCape;
		private volatile ClientAsset.@Nullable Texture lastElytra;
		private volatile @Nullable PlayerModelType lastModel;
		private volatile @Nullable PlayerSkin cachedSkin;

		LoadedSkin(
				String fileName,
				String stemLower,
				Path sourcePath,
				int sourceWidth,
				int sourceHeight,
				boolean autoSlim,
				Identifier skinTextureId,
				Identifier headTextureId,
				DynamicTexture skinTexture,
				DynamicTexture headTexture
		) {
			this.fileName = fileName;
			this.stemLower = stemLower;
			this.sourcePath = sourcePath;
			this.sourceWidth = sourceWidth;
			this.sourceHeight = sourceHeight;
			this.autoSlim = autoSlim;
			this.skinTextureId = skinTextureId;
			this.headTextureId = headTextureId;
			this.bodyAsset = new ClientAsset.ResourceTexture(skinTextureId, skinTextureId);
			this.skinTexture = skinTexture;
			this.headTexture = headTexture;
		}

		public PlayerSkin buildOrReuse(PlayerSkin original, SskinConfig.ModelMode mode, boolean preserveCapes) {
			PlayerModelType resolvedModel = switch (mode) {
				case WIDE -> PlayerModelType.WIDE;
				case SLIM -> PlayerModelType.SLIM;
				case AUTO -> this.autoSlim ? PlayerModelType.SLIM : PlayerModelType.WIDE;
			};

			ClientAsset.Texture cape = preserveCapes ? original.cape() : null;
			ClientAsset.Texture elytra = preserveCapes ? original.elytra() : null;

			PlayerSkin existing = this.cachedSkin;
			if (existing != null
					&& this.lastModel == resolvedModel
					&& Objects.equals(this.lastCape, cape)
					&& Objects.equals(this.lastElytra, elytra)) {
				return existing;
			}

			PlayerSkin rebuilt = PlayerSkin.insecure(this.bodyAsset, cape, elytra, resolvedModel);
			this.lastCape = cape;
			this.lastElytra = elytra;
			this.lastModel = resolvedModel;
			this.cachedSkin = rebuilt;
			return rebuilt;
		}

		void close() {
			this.skinTexture.close();
			this.headTexture.close();
			this.cachedSkin = null;
		}
	}

	public static void reloadSkins() {
		Minecraft mc = Minecraft.getInstance();
		if (mc == null || mc.getTextureManager() == null) {
			return;
		}
		if (!mc.isSameThread()) {
			mc.execute(OfflineSkinManager::reloadSkins);
			return;
		}

		SskinConfig config = SskinConfig.get();
		SskinConfig.ensureDirectories();

		// Release previous GPU textures cleanly
		for (LoadedSkin old : ORDERED_SKINS) {
			old.close();
		}
		SKINS_BY_FILE.clear();
		SKINS_BY_USERNAME.clear();
		SELECTED_SKIN = null;

		generationCounter++;
		TextureManager textureManager = mc.getTextureManager();
		List<Path> searchDirs = new ArrayList<>();
		searchDirs.add(SskinConfig.getPrimarySkinsDir());
		if (config.scanModsSskinFolder) {
			searchDirs.add(SskinConfig.getModsSskinDir());
		}
		Path legacyRoot = SskinConfig.getLegacyRootSkinsDir();
		if (Files.isDirectory(legacyRoot)) {
			searchDirs.add(legacyRoot);
		}

		List<LoadedSkin> loadedList = new ArrayList<>();
		int index = 0;

		for (Path dir : searchDirs) {
			if (!Files.isDirectory(dir)) {
				continue;
			}
			List<Path> pngFiles;
			try (Stream<Path> stream = Files.list(dir)) {
				pngFiles = stream
						.filter(Files::isRegularFile)
						.filter(p -> p.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".png"))
						.sorted(Comparator.comparing(p -> p.getFileName().toString().toLowerCase(Locale.ROOT)))
						.toList();
			} catch (IOException e) {
				LOGGER.warn("Failed scanning skin directory {}", dir, e);
				continue;
			}

			for (Path png : pngFiles) {
				String fileName = png.getFileName().toString();
				String fileKey = fileName.toLowerCase(Locale.ROOT);
				if (SKINS_BY_FILE.containsKey(fileKey)) {
					continue;
				}
				try {
					SkinImageProcessor.ProcessedSkin processed = SkinImageProcessor.loadAndNormalize(png);
					String suffix = "g" + generationCounter + "_" + (index++);
					Identifier skinId = Identifier.fromNamespaceAndPath(MOD_ID, "skins/" + suffix);
					Identifier headId = Identifier.fromNamespaceAndPath(MOD_ID, "heads/" + suffix);

					DynamicTexture skinDyn = new DynamicTexture(() -> "sskin:" + fileName, processed.skinImage());
					DynamicTexture headDyn = new DynamicTexture(() -> "sskin_head:" + fileName, processed.headPreviewImage());

					textureManager.register(skinId, skinDyn);
					textureManager.register(headId, headDyn);

					String stem = fileKey.substring(0, fileKey.length() - 4);
					LoadedSkin entry = new LoadedSkin(
							fileName,
							stem,
							png,
							processed.sourceWidth(),
							processed.sourceHeight(),
							processed.autoSlim(),
							skinId,
							headId,
							skinDyn,
							headDyn
					);

					SKINS_BY_FILE.put(fileKey, entry);
					SKINS_BY_USERNAME.putIfAbsent(stem, entry);
					loadedList.add(entry);
				} catch (Exception e) {
					LOGGER.warn("Skipping invalid offline skin {}: {}", fileName, e.getMessage());
				}
			}
		}

		ORDERED_SKINS = Collections.unmodifiableList(loadedList);
		refreshSelectedReference();
		texturesReady = true;
	}

	public static void refreshSelectedReference() {
		String wanted = SskinConfig.get().selectedSkin;
		if (wanted == null || wanted.isEmpty()) {
			SELECTED_SKIN = null;
			return;
		}
		SELECTED_SKIN = SKINS_BY_FILE.get(wanted.toLowerCase(Locale.ROOT));
	}

	public static List<LoadedSkin> getSkins() {
		return ORDERED_SKINS;
	}

	public static @Nullable LoadedSkin getSelectedSkin() {
		return SELECTED_SKIN;
	}

	public static void selectSkin(@Nullable String fileName) {
		SskinConfig config = SskinConfig.get();
		config.selectedSkin = fileName == null ? "" : fileName;
		refreshSelectedReference();
		SskinConfig.save();
	}

	public static @Nullable LoadedSkin importSkinFile(Path externalPng) throws IOException {
		// Validate PNG first before copying into primary skins folder
		SkinImageProcessor.ProcessedSkin probe = SkinImageProcessor.loadAndNormalize(externalPng);
		probe.skinImage().close();
		probe.headPreviewImage().close();

		SskinConfig.ensureDirectories();
		String fileName = externalPng.getFileName().toString();
		if (!fileName.toLowerCase(Locale.ROOT).endsWith(".png")) {
			fileName = fileName + ".png";
		}
		Path dest = SskinConfig.getPrimarySkinsDir().resolve(fileName);
		Files.copy(externalPng, dest, StandardCopyOption.REPLACE_EXISTING);

		reloadSkins();
		selectSkin(fileName);
		return SELECTED_SKIN;
	}

	/**
	 * Hot-path skin resolver called from PlayerInfo#getSkin() (before cape mixins on AbstractClientPlayer).
	 * Performs zero disk I/O and zero per-frame allocations in steady state.
	 */
	public static @Nullable PlayerSkin resolveForProfile(@Nullable GameProfile profile, PlayerSkin original) {
		if (!texturesReady || profile == null) {
			return null;
		}
		SskinConfig config = SskinConfig.get();
		if (!config.enabled) {
			return null;
		}

		LoadedSkin match = null;
		if (config.matchByUsername && !SKINS_BY_USERNAME.isEmpty()) {
			String name = profile.name();
			if (name != null && !name.isEmpty()) {
				match = SKINS_BY_USERNAME.get(name.toLowerCase(Locale.ROOT));
			}
		}

		if (match == null) {
			LoadedSkin selected = SELECTED_SKIN;
			if (selected != null) {
				if (config.applySelectedToAllPlayers) {
					match = selected;
				} else if (config.applySelectedToLocalPlayer && isLocalProfile(profile)) {
					match = selected;
				}
			}
		}

		if (match == null) {
			return null;
		}

		return match.buildOrReuse(original, config.modelMode, config.preserveExternalCapes);
	}

	private static boolean isLocalProfile(GameProfile profile) {
		Minecraft mc = Minecraft.getInstance();
		LocalPlayer local = mc.player;
		if (local != null) {
			GameProfile localProfile = local.getGameProfile();
			return Objects.equals(profile.id(), localProfile.id())
					|| profile.name().equalsIgnoreCase(localProfile.name());
		}
		return profile.name().equalsIgnoreCase(mc.getUser().getName());
	}

	/**
	 * Fallback resolver when AbstractClientPlayer has no PlayerInfo.
	 */
	public static @Nullable PlayerSkin resolveForPlayer(AbstractClientPlayer player, PlayerSkin original) {
		return resolveForProfile(player.getGameProfile(), original);
	}
}
