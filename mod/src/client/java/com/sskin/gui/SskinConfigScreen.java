package com.sskin.gui;

import com.sskin.config.SskinConfig;
import com.sskin.skin.OfflineSkinManager;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.toasts.SystemToast;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Util;
import org.jspecify.annotations.Nullable;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class SskinConfigScreen extends Screen {
	private static final int ROW_HEIGHT = 24;
	private static final int HEAD_SIZE = 20;

	private final @Nullable Screen parent;
	private final List<Button> skinRowButtons = new ArrayList<>();
	private final List<OfflineSkinManager.LoadedSkin> visibleSkins = new ArrayList<>();
	private final List<OfflineSkinManager.LoadedSkin> filteredSkins = new ArrayList<>();

	private @Nullable EditBox searchBox;
	private @Nullable Button prevPageButton;
	private @Nullable Button nextPageButton;
	private @Nullable Button clearSkinButton;

	private String searchQuery = "";
	private int pageIndex = 0;
	private int rowsPerPage = 6;
	private int leftColX;
	private int leftColWidth;
	private int listTopY;
	private int rightColX;
	private int rightColWidth;

	public SskinConfigScreen(@Nullable Screen parent) {
		super(Component.translatable("sskin.title"));
		this.parent = parent;
	}

	@Override
	protected void init() {
		this.clearWidgets();
		this.skinRowButtons.clear();

		int padding = 20;
		int gap = 16;
		int usableWidth = Math.min(this.width - padding * 2, 620);
		int startX = (this.width - usableWidth) / 2;

		this.leftColX = startX;
		this.leftColWidth = (usableWidth - gap) / 2;
		this.rightColX = startX + this.leftColWidth + gap;
		this.rightColWidth = usableWidth - this.leftColWidth - gap;

		int topY = 44;
		this.searchBox = new EditBox(
				this.font,
				this.leftColX,
				topY,
				this.leftColWidth,
				20,
				this.searchBox,
				Component.translatable("sskin.search.placeholder")
		);
		this.searchBox.setHint(Component.translatable("sskin.search.placeholder"));
		this.searchBox.setValue(this.searchQuery);
		this.searchBox.setResponder(value -> {
			this.searchQuery = value;
			this.pageIndex = 0;
			this.rebuildFilteredAndRowButtons();
		});
		this.addRenderableWidget(this.searchBox);

		this.listTopY = topY + 26;
		int bottomControlsY = this.height - 62;
		int availableListHeight = Math.max(ROW_HEIGHT * 2, bottomControlsY - 26 - this.listTopY);
		this.rowsPerPage = Math.max(2, availableListHeight / ROW_HEIGHT);

		// Pagination row
		int pageY = bottomControlsY - 24;
		int navW = 46;
		this.prevPageButton = Button.builder(Component.literal("< Prev"), btn -> {
			if (this.pageIndex > 0) {
				this.pageIndex--;
				this.rebuildFilteredAndRowButtons();
			}
		}).pos(this.leftColX, pageY).size(navW, 20).build();
		this.addRenderableWidget(this.prevPageButton);

		this.nextPageButton = Button.builder(Component.literal("Next >"), btn -> {
			int totalPages = Math.max(1, (this.filteredSkins.size() + this.rowsPerPage - 1) / this.rowsPerPage);
			if (this.pageIndex + 1 < totalPages) {
				this.pageIndex++;
				this.rebuildFilteredAndRowButtons();
			}
		}).pos(this.leftColX + this.leftColWidth - navW, pageY).size(navW, 20).build();
		this.addRenderableWidget(this.nextPageButton);

		// Left folder & reload actions
		int halfLeft = (this.leftColWidth - 4) / 2;
		this.addRenderableWidget(Button.builder(Component.translatable("sskin.action.open_skins"), btn -> {
			SskinConfig.ensureDirectories();
			Util.getPlatform().openUri(SskinConfig.getPrimarySkinsDir().toUri());
		}).pos(this.leftColX, bottomControlsY).size(halfLeft, 20).build());

		this.addRenderableWidget(Button.builder(Component.translatable("sskin.action.open_mods_skins"), btn -> {
			SskinConfig.ensureDirectories();
			Util.getPlatform().openUri(SskinConfig.getModsSskinDir().toUri());
		}).pos(this.leftColX + halfLeft + 4, bottomControlsY).size(this.leftColWidth - halfLeft - 4, 20).build());

		this.addRenderableWidget(Button.builder(Component.translatable("sskin.action.reload"), btn -> {
			OfflineSkinManager.reloadSkins();
			this.rebuildFilteredAndRowButtons();
		}).pos(this.leftColX, bottomControlsY + 24).size(this.leftColWidth, 20).build());

		// Right panel: selected skin clear + settings toggles
		SskinConfig config = SskinConfig.get();
		int settingY = topY + 54;
		int rowStep = 23;

		this.clearSkinButton = Button.builder(Component.translatable("sskin.action.clear"), btn -> {
			OfflineSkinManager.selectSkin("");
			this.rebuildFilteredAndRowButtons();
		}).pos(this.rightColX + 48, topY + 22).size(this.rightColWidth - 48, 20).build();
		this.addRenderableWidget(this.clearSkinButton);

		this.addRenderableWidget(Button.builder(boolLabel("sskin.option.enabled", config.enabled), btn -> {
			config.enabled = !config.enabled;
			btn.setMessage(boolLabel("sskin.option.enabled", config.enabled));
			SskinConfig.save();
		}).pos(this.rightColX, settingY).size(this.rightColWidth, 20).build());

		this.addRenderableWidget(Button.builder(modelLabel(config.modelMode), btn -> {
			config.modelMode = config.modelMode.next();
			btn.setMessage(modelLabel(config.modelMode));
			SskinConfig.save();
		}).pos(this.rightColX, settingY + rowStep).size(this.rightColWidth, 20).build());

		this.addRenderableWidget(Button.builder(boolLabel("sskin.option.apply_self", config.applySelectedToLocalPlayer), btn -> {
			config.applySelectedToLocalPlayer = !config.applySelectedToLocalPlayer;
			btn.setMessage(boolLabel("sskin.option.apply_self", config.applySelectedToLocalPlayer));
			SskinConfig.save();
		}).pos(this.rightColX, settingY + rowStep * 2).size(this.rightColWidth, 20).build());

		this.addRenderableWidget(Button.builder(boolLabel("sskin.option.match_username", config.matchByUsername), btn -> {
			config.matchByUsername = !config.matchByUsername;
			btn.setMessage(boolLabel("sskin.option.match_username", config.matchByUsername));
			SskinConfig.save();
		}).pos(this.rightColX, settingY + rowStep * 3).size(this.rightColWidth, 20).build());

		this.addRenderableWidget(Button.builder(boolLabel("sskin.option.preserve_cape", config.preserveExternalCapes), btn -> {
			config.preserveExternalCapes = !config.preserveExternalCapes;
			btn.setMessage(boolLabel("sskin.option.preserve_cape", config.preserveExternalCapes));
			SskinConfig.save();
		}).pos(this.rightColX, settingY + rowStep * 4).size(this.rightColWidth, 20).build());

		this.addRenderableWidget(Button.builder(boolLabel("sskin.option.scan_mods_folder", config.scanModsSskinFolder), btn -> {
			config.scanModsSskinFolder = !config.scanModsSskinFolder;
			btn.setMessage(boolLabel("sskin.option.scan_mods_folder", config.scanModsSskinFolder));
			SskinConfig.save();
			OfflineSkinManager.reloadSkins();
			this.rebuildFilteredAndRowButtons();
		}).pos(this.rightColX, settingY + rowStep * 5).size(this.rightColWidth, 20).build());

		this.addRenderableWidget(Button.builder(boolLabel("sskin.option.apply_all_offline", config.applySelectedToAllPlayers), btn -> {
			config.applySelectedToAllPlayers = !config.applySelectedToAllPlayers;
			btn.setMessage(boolLabel("sskin.option.apply_all_offline", config.applySelectedToAllPlayers));
			SskinConfig.save();
		}).pos(this.rightColX, settingY + rowStep * 6).size(this.rightColWidth, 20).build());

		// Done button
		this.addRenderableWidget(Button.builder(Component.translatable("sskin.action.done"), btn -> {
			SskinConfig.save();
			this.onClose();
		}).pos(this.rightColX, bottomControlsY + 24).size(this.rightColWidth, 20).build());

		this.rebuildFilteredAndRowButtons();
	}

	private void rebuildFilteredAndRowButtons() {
		for (Button oldBtn : this.skinRowButtons) {
			this.removeWidget(oldBtn);
		}
		this.skinRowButtons.clear();
		this.visibleSkins.clear();
		this.filteredSkins.clear();

		String q = this.searchQuery.trim().toLowerCase(Locale.ROOT);
		for (OfflineSkinManager.LoadedSkin skin : OfflineSkinManager.getSkins()) {
			if (q.isEmpty() || skin.fileName.toLowerCase(Locale.ROOT).contains(q)) {
				this.filteredSkins.add(skin);
			}
		}

		int totalPages = Math.max(1, (this.filteredSkins.size() + this.rowsPerPage - 1) / this.rowsPerPage);
		if (this.pageIndex >= totalPages) {
			this.pageIndex = totalPages - 1;
		}

		int start = this.pageIndex * this.rowsPerPage;
		int end = Math.min(this.filteredSkins.size(), start + this.rowsPerPage);
		OfflineSkinManager.LoadedSkin selected = OfflineSkinManager.getSelectedSkin();

		for (int i = start; i < end; i++) {
			OfflineSkinManager.LoadedSkin skin = this.filteredSkins.get(i);
			this.visibleSkins.add(skin);

			int rowIndex = i - start;
			int rowY = this.listTopY + rowIndex * ROW_HEIGHT;
			boolean isSelected = selected != null && selected.fileName.equalsIgnoreCase(skin.fileName);

			String tag = skin.sourceWidth + "x" + skin.sourceHeight + (skin.autoSlim ? " Slim" : " Wide");
			String labelText = (isSelected ? "* " : "") + trimName(skin.fileName) + " [" + tag + "]";

			Button rowBtn = Button.builder(Component.literal(labelText), btn -> {
				OfflineSkinManager.selectSkin(skin.fileName);
				this.rebuildFilteredAndRowButtons();
			}).pos(this.leftColX + HEAD_SIZE + 4, rowY + 1).size(this.leftColWidth - HEAD_SIZE - 4, 20).build();

			this.skinRowButtons.add(rowBtn);
			this.addRenderableWidget(rowBtn);
		}

		if (this.prevPageButton != null) {
			this.prevPageButton.active = this.pageIndex > 0;
		}
		if (this.nextPageButton != null) {
			this.nextPageButton.active = this.pageIndex + 1 < totalPages;
		}
		if (this.clearSkinButton != null) {
			this.clearSkinButton.active = selected != null;
		}
	}

	private static String trimName(String name) {
		String base = name.endsWith(".png") ? name.substring(0, name.length() - 4) : name;
		return base.length() > 16 ? base.substring(0, 15) + "…" : base;
	}

	private static Component boolLabel(String key, boolean value) {
		return Component.translatable(key).append(": ").append(value ? "ON" : "OFF");
	}

	private static Component modelLabel(SskinConfig.ModelMode mode) {
		return Component.translatable("sskin.option.model")
				.append(": ")
				.append(Component.translatable(mode.translationKey()));
	}

	@Override
	public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
		super.extractRenderState(graphics, mouseX, mouseY, delta);

		graphics.centeredText(this.font, this.title, this.width / 2, 12, 0xFFFFFFFF);
		graphics.centeredText(this.font, Component.translatable("sskin.subtitle"), this.width / 2, 26, 0xFFAAAAAA);
		graphics.centeredText(this.font, Component.literal("Made by Samirjod12"), this.width / 2, this.height - 12, 0xFF71717A);

		// Render head icons for visible skin rows
		OfflineSkinManager.LoadedSkin selected = OfflineSkinManager.getSelectedSkin();
		for (int i = 0; i < this.visibleSkins.size(); i++) {
			OfflineSkinManager.LoadedSkin skin = this.visibleSkins.get(i);
			int rowY = this.listTopY + i * ROW_HEIGHT;
			boolean isSelected = selected != null && selected.fileName.equalsIgnoreCase(skin.fileName);

			int frameColor = isSelected ? 0xFFA855F7 : 0xFF3F3F46;
			graphics.fill(this.leftColX - 1, rowY, this.leftColX + HEAD_SIZE + 1, rowY + HEAD_SIZE + 2, frameColor);
			graphics.blit(
					RenderPipelines.GUI_TEXTURED,
					skin.headTextureId,
					this.leftColX,
					rowY + 1,
					0.0F,
					0.0F,
					HEAD_SIZE,
					HEAD_SIZE,
					HEAD_SIZE,
					HEAD_SIZE,
					0xFFFFFFFF
			);
		}

		if (this.filteredSkins.isEmpty()) {
			graphics.text(this.font, Component.translatable("sskin.status.empty"), this.leftColX, this.listTopY + 12, 0xFF94A3B8, false);
		}

		int totalPages = Math.max(1, (this.filteredSkins.size() + this.rowsPerPage - 1) / this.rowsPerPage);
		int pageY = this.height - 86;
		graphics.centeredText(
				this.font,
				Component.literal((this.pageIndex + 1) + " / " + totalPages + " (" + this.filteredSkins.size() + ")"),
				this.leftColX + this.leftColWidth / 2,
				pageY + 6,
				0xFFCBD5E1
		);

		// Right-side active skin preview header
		int previewY = 44;
		graphics.fill(this.rightColX, previewY, this.rightColX + 42, previewY + 42, selected != null ? 0xFFA855F7 : 0xFF27272A);
		graphics.fill(this.rightColX + 1, previewY + 1, this.rightColX + 41, previewY + 41, 0xFF18181B);
		if (selected != null) {
			graphics.blit(
					RenderPipelines.GUI_TEXTURED,
					selected.headTextureId,
					this.rightColX + 1,
					previewY + 1,
					0.0F,
					0.0F,
					40,
					40,
					40,
					40,
					0xFFFFFFFF
			);
			String spec = selected.sourceWidth + "x" + selected.sourceHeight + " · " + (selected.autoSlim ? "Slim" : "Wide");
			graphics.text(this.font, Component.literal(trimName(selected.fileName)), this.rightColX + 48, previewY + 1, 0xFFFFFFFF, true);
			graphics.text(this.font, Component.literal(spec), this.rightColX + 48, previewY + 11, 0xFFC084FC, false);
		} else {
			graphics.text(this.font, Component.literal("Default Player Skin"), this.rightColX + 48, previewY + 4, 0xFFCBD5E1, false);
		}
	}

	@Override
	public void onFilesDrop(List<Path> paths) {
		int imported = 0;
		for (Path path : paths) {
			String name = path.getFileName().toString().toLowerCase(Locale.ROOT);
			if (!name.endsWith(".png")) {
				continue;
			}
			try {
				OfflineSkinManager.importSkinFile(path);
				imported++;
			} catch (Exception ignored) {
				SystemToast.add(
						this.minecraft.gui.toastManager(),
						SystemToast.SystemToastId.PERIODIC_NOTIFICATION,
						Component.translatable("sskin.title"),
						Component.translatable("sskin.toast.import_failed")
				);
			}
		}
		if (imported > 0) {
			this.rebuildFilteredAndRowButtons();
			SystemToast.add(
					this.minecraft.gui.toastManager(),
					SystemToast.SystemToastId.PERIODIC_NOTIFICATION,
					Component.translatable("sskin.title"),
					Component.translatable("sskin.toast.imported")
			);
		}
	}

	@Override
	public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
		int totalPages = Math.max(1, (this.filteredSkins.size() + this.rowsPerPage - 1) / this.rowsPerPage);
		if (scrollY < 0 && this.pageIndex + 1 < totalPages) {
			this.pageIndex++;
			this.rebuildFilteredAndRowButtons();
			return true;
		} else if (scrollY > 0 && this.pageIndex > 0) {
			this.pageIndex--;
			this.rebuildFilteredAndRowButtons();
			return true;
		}
		return super.mouseScrolled(mouseX, mouseY, scrollX, scrollY);
	}

	@Override
	public boolean keyPressed(KeyEvent input) {
		if (this.searchBox != null && this.searchBox.keyPressed(input)) {
			return true;
		}
		return super.keyPressed(input);
	}

	@Override
	public boolean charTyped(CharacterEvent input) {
		if (this.searchBox != null && this.searchBox.charTyped(input)) {
			return true;
		}
		return super.charTyped(input);
	}

	@Override
	public void onClose() {
		SskinConfig.save();
		if (this.minecraft != null) {
			this.minecraft.gui.setScreen(this.parent);
		}
	}
}
