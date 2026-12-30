# Web Block Game

A small Minecraft-style browser game with no external dependencies. It includes 44 NPC bots that wander around the world.

## Run on localhost

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser.

## Controls

- **WASD** or **arrow keys**: move
- **Left-click**: remove a block
- **Right-click**: add a block
- **R** or **Reset world**: regenerate the world and bots
