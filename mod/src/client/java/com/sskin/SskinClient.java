package com.sskin;

import com.sskin.config.SskinConfig;
import com.sskin.skin.OfflineSkinManager;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;

public final class SskinClient implements ClientModInitializer {
	public static final String MOD_ID = "sskin";

	@Override
	public void onInitializeClient() {
		SskinConfig.load();
		ClientLifecycleEvents.CLIENT_STARTED.register(client -> OfflineSkinManager.reloadSkins());
	}
}
