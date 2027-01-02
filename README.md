# Palete

An offline colour-dot puzzle for iPhone, by Helder Ferreira.

The main screen lets you play, change level or change difficulty. Tap the sphere at the front of one of the 3 queues. It circles the picture and clears matching dots until its number runs out. If it still has colour after a full lap, it rests in one of the 4 slots, and you can tap it to send it round again. You lose when a sphere comes back and all 4 slots are full. When only 4 spheres are left, they circle by themselves until the picture is clear. Clear every dot to win.

There are three difficulties with separate progress: Principiante, Avançado (about 50% more dots and spheres, and more colours) and Perito (about 100% more). The interface is in European Portuguese.

## Put it on your iPhone

1. Make this repository public: **Settings > General > Danger Zone > Change visibility**.
2. Turn on hosting: **Settings > Pages > Deploy from a branch > `main` / `(root)` > Save**. The app appears at `https://ferreirahf.github.io/palete/` after a minute or two.
3. Open that address in Safari, then **Share > Add to Home Screen**.

Open it once from the Home Screen while online. After that it works without a connection.

## Release an update

Change the files you want, then raise `version` in `version.js`. Installed copies find the new version the next time they open. New files must also be added to the list in `sw.js`.

## Files

| File | What it does |
| --- | --- |
| `js/pictures.js` | Draws the random objects, animals and scenery |
| `js/levels.js` | Builds the queues, with a solution guaranteed |
| `js/app.js` | The game, saving and updates |
| `js/sound.js` | Plays the music and the win and lose sounds |
| `tools/music.js`, `tools/music.py` | Compose it and save the files in `audio/` |
| `sw.js` | Offline copy |
| `version.js` | Name, version and author |
| `tools/check-levels.mjs` | Checks levels (`npm test`) |
| `tools/icons.py` | Makes the PNG icons from `icons/icon.svg` |

Run it locally with `npm start`, then open `http://localhost:8080`.
