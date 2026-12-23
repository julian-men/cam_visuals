# Live Camera Visual Art Studio

A browser app that turns your camera into a live CCTV-style picture, with visual effects and a box that follows your head or whole body. Built with React and Vite.

## Features

- **Visual modes:** Clean, Posterize, RGB Split and Motion Trails, with intensity, posterize level and trail amount controls.
- **Tracking:** a box follows the head or the whole body. With several people in view, it follows one of them.
- **CCTV picture:** natural color with pixelated saturation, a slight wide-angle curve, vignette and scan lines.
- **Monitor bars:** camera ID, live indicator, local date and time, elapsed session time and tracking status.
- **Display:** horizontal mirror and fullscreen presentation.
- **Accessibility:** labeled keyboard controls, visible focus, status messages and reduced-motion support.

## Privacy

Video is processed in the browser. The app does not record, store or upload footage, and never asks for the microphone. The tracking model and its runtime are served with the app, not from a CDN.

`@mediapipe/tasks-vision` is pinned to `0.10.32` on purpose. Newer releases send usage metrics to Google, so check for that before upgrading.

## Run it

```sh
npm install
npm run dev
```

Browsers only allow camera access on `localhost` or over HTTPS, so testing on a phone needs an HTTPS address.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Check the code with ESLint |

## Code layout

| File | Role |
| --- | --- |
| `src/hooks/useCamera.js` | Camera start, stop, cleanup and errors |
| `src/lib/renderer.js` | Visual modes |
| `src/lib/lens.js` | CCTV picture treatment; pixel size and saturation are set here |
| `src/lib/bodyTracker.js` | Person detection, smoothing and tracking loss |
| `src/lib/bodyFrame.js` | Head and body boxes from pose landmarks |
| `src/lib/overlay.js` | Draws the tracking box |
| `src/components/` | Stage, clock and controls |

## Limitations

- Tracking boxes are estimates from body landmarks, not exact outlines.
- Tracking can switch person when people cross paths.
- Tracking needs WebGL. Without it the camera and visual modes still work.

## License

[MIT](LICENSE)
