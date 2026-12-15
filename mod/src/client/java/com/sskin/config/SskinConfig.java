package com.sskin.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import net.fabricmc.loader.api.FabricLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;

public final class SskinConfig {
	private static final Logger LOGGER = LoggerFactory.getLogger("sskin");
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static final Path CONFIG_FILE = FabricLoader.getInstance().getConfigDir().resolve("sskin/sskin.json");

	private static volatile SskinConfig instance = new SskinConfig();

	public enum ModelMode {
		AUTO("sskin.option.model.auto"),
		WIDE("sskin.option.model.wide"),
		SLIM("sskin.option.model.slim");

		private final String translationKey;

		ModelMode(String translationKey) {
			this.translationKey = translationKey;
		}

		public String translationKey() {
			return translationKey;
		}

		public ModelMode next() {
			ModelMode[] values = values();
			return values[(ordinal() + 1) % values.length];
		}
	}

	public boolean enabled = true;
	public String selectedSkin = "";
	public ModelMode modelMode = ModelMode.AUTO;
	public boolean applySelectedToLocalPlayer = true;
	public boolean matchByUsername = true;
	public boolean applySelectedToAllPlayers = false;
	public boolean preserveExternalCapes = true;
	public boolean scanModsSskinFolder = true;

	public static SskinConfig get() {
		return instance;
	}

	public static Path getPrimarySkinsDir() {
		return FabricLoader.getInstance().getConfigDir().resolve("sskin/skins");
	}

	public static Path getModsSskinDir() {
		return FabricLoader.getInstance().getGameDir().resolve("mods/sskin");
	}

	public static Path getLegacyRootSkinsDir() {
		return FabricLoader.getInstance().getGameDir().resolve("sskin");
	}

	public static void ensureDirectories() {
		try {
			Files.createDirectories(CONFIG_FILE.getParent());
			Files.createDirectories(getPrimarySkinsDir());
			if (instance.scanModsSskinFolder) {
				Files.createDirectories(getModsSskinDir());
			}
		} catch (IOException e) {
			LOGGER.warn("Failed to create Sskin directories", e);
		}
	}

	public static void load() {
		ensureDirectories();
		if (Files.isRegularFile(CONFIG_FILE)) {
			try (Reader reader = Files.newBufferedReader(CONFIG_FILE)) {
				SskinConfig loaded = GSON.fromJson(reader, SskinConfig.class);
				if (loaded != null) {
					if (loaded.selectedSkin == null) {
						loaded.selectedSkin = "";
					}
					if (loaded.modelMode == null) {
						loaded.modelMode = ModelMode.AUTO;
					}
					instance = loaded;
					ensureDirectories();
					return;
				}
			} catch (Exception e) {
				LOGGER.warn("Failed to read Sskin config, using defaults", e);
			}
		}
		save();
	}

	public static void save() {
		try {
			Files.createDirectories(CONFIG_FILE.getParent());
			try (Writer writer = Files.newBufferedWriter(CONFIG_FILE)) {
				GSON.toJson(instance, writer);
			}
		} catch (IOException e) {
			LOGGER.warn("Failed to save Sskin config", e);
		}
	}
}
