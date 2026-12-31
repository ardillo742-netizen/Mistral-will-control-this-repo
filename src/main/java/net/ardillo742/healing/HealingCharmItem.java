package net.ardillo742.healing;

import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;

public class HealingCharmItem extends Item {
    private static final float HEAL_AMOUNT = 4.0F;
    private static final int COOLDOWN_TICKS = 20 * 60;

    public HealingCharmItem(Properties properties) {
        super(properties);
    }

    @Override
    public InteractionResult use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (player.getCooldowns().isOnCooldown(stack)) {
            if (!level.isClientSide()) {
                player.sendSystemMessage(Component.translatable("message.healing_charm.cooldown"));
            }
            return InteractionResult.FAIL;
        }
        if (player.getHealth() >= player.getMaxHealth()) {
            return InteractionResult.FAIL;
        }
        if (!level.isClientSide()) {
            player.heal(HEAL_AMOUNT);
            player.sendSystemMessage(Component.translatable("message.healing_charm.healed"));
        }
        player.getCooldowns().addCooldown(stack, COOLDOWN_TICKS);
        return InteractionResult.SUCCESS;
    }
}
