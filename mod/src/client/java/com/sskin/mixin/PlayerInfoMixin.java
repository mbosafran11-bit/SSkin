package com.sskin.mixin;

import com.mojang.authlib.GameProfile;
import com.sskin.config.SskinConfig;
import com.sskin.skin.OfflineSkinManager;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.world.entity.player.PlayerSkin;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(PlayerInfo.class)
public abstract class PlayerInfoMixin {

	@Shadow
	public abstract GameProfile getProfile();

	@Inject(method = "getSkin", at = @At("RETURN"), cancellable = true)
	private void sskin$overrideOfflineSkin(CallbackInfoReturnable<PlayerSkin> cir) {
		if (!SskinConfig.get().enabled) {
			return;
		}
		PlayerSkin original = cir.getReturnValue();
		PlayerSkin custom = OfflineSkinManager.resolveForProfile(this.getProfile(), original);
		if (custom != null && custom != original) {
			cir.setReturnValue(custom);
		}
	}
}
