# ankle360_playground

An interactive 3D playground for the Ankle360 product. Spin it, switch between solid and wireframe, pull it apart, try logos on the top plate, recolour parts, and export stills as SVG, PNG or GLB.

Built with [Vite](https://vite.dev) and [three.js](https://threejs.org). No framework.

## Run it on your computer

Needs Node 20.19 or newer (or 22.12 or newer).

```bash
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. Opening `index.html` by double-clicking will not work.

## Put it online with Netlify

1. Push this project to a GitHub repo. It can be private.
2. In Netlify, add a new project, import from GitHub and pick the repo.
3. Leave the build settings as they are and deploy. `netlify.toml` already sets them (build command `npm run build`, publish folder `dist`).

Every push to `main` rebuilds and updates the site, so there is no need to run `npm run build` first.

The site is public unless you turn on password protection in Netlify. Anyone with the link can view the product and download the 3D model.

## Change something and update the site

Edit and push:

```bash
git add .
git commit -m "Update playground"
git push
```

To check the finished build on your computer first, run `npm run build`, then `npm run preview`.

## Where things are

| Path | What it is |
| --- | --- |
| `src/config.js` | Presets, colours, views, logo names and starting values. Start here. |
| `src/main.js` | The 3D scene, controls and exports |
| `src/plate.js` | Geometry for cutting the logo into the top plate |
| `src/style.css` | The look of the control panel |
| `index.html` | The control panel's markup |
| `public/models/` | The 3D model, its contour lines and the logo shapes |
| `netlify.toml` | Build settings for Netlify |
| `dist/` | The built site. Made by `npm run build` and not stored in the repo. |

Settings are remembered in each visitor's browser. To see the starting values again, clear the site's data or use a private window.
