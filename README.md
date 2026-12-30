# Healing Charm

A Fabric mod for Minecraft Java Edition 26.4.1.

## Features

- `/heal` restores the executing player's full health and hunger. It requires operator permission.
- The craftable **Healing Charm** restores 2 hearts when used with right-click.
- The Healing Charm is not consumed and has a 60-second cooldown.
- Recipe: 1 golden apple + 1 redstone + 1 diamond.

## Requirements

- Java 25
- Fabric Loader 0.20.1 or newer
- Fabric API 0.170.1+26.4.1
- Minecraft Java Edition 26.4.1

## Build

```sh
./gradlew build
```

The mod jar is written to `build/libs/healing-charm-1.0.0.jar`. Copy it into your server's `mods` folder together with Fabric API.
