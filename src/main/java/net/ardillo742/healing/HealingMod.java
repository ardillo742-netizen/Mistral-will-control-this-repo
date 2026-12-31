package net.ardillo742.healing;

import com.mojang.brigadier.Command;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.permissions.Permissions;
import net.minecraft.world.food.FoodData;
import net.minecraft.world.item.Item;

public class HealingMod implements ModInitializer {
    public static final String MOD_ID = "healing_charm";

    @Override
    public void onInitialize() {
        registerHealingCharm();
        CommandRegistrationCallback.EVENT.register((dispatcher, registryAccess, selection) ->
            dispatcher.register(Commands.literal("heal")
                .requires(source -> source.permissions().hasPermission(Permissions.COMMANDS_MODERATOR))
                .executes(HealingMod::heal))
        );
    }

    private static void registerHealingCharm() {
        Identifier id = Identifier.fromNamespaceAndPath(MOD_ID, "healing_charm");
        ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, id);
        Item item = new HealingCharmItem(new Item.Properties().setId(key).stacksTo(1));
        Registry.register(BuiltInRegistries.ITEM, key, item);
    }

    private static int heal(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        ServerPlayer player = context.getSource().getPlayerOrException();
        player.setHealth(player.getMaxHealth());
        FoodData foodData = player.getFoodData();
        foodData.setFoodLevel(20);
        foodData.setSaturation(20.0F);
        context.getSource().sendSuccess(() -> Component.literal("Health and hunger restored."), false);
        return Command.SINGLE_SUCCESS;
    }
}
