package com.sskin.mixin;

import com.sskin.config.SskinConfig;
import com.sskin.skin.OfflineSkinManager;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.world.entity.player.PlayerSkin;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = AbstractClientPlayer.class, priority = 950)
public abstract class AbstractClientPlayerMixin {

	@Inject(method = "getSkin", at = @At("RETURN"), cancellable = true)
	private void sskin$overrideOfflineSkin(CallbackInfoReturnable<PlayerSkin> cir) {
		if (!SskinConfig.get().enabled) {
			return;
		}
		PlayerSkin original = cir.getReturnValue();
		PlayerSkin custom = OfflineSkinManager.resolveForPlayer((AbstractClientPlayer) (Object) this, original);
		if (custom != null && custom != original) {
			cir.setReturnValue(custom);
		}
	}
}
