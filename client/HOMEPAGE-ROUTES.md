# Homepage routes and hero

- `/`: MainHome, using the existing Home2 body with a new modular MainHero.
- `/home-2`: previous primary Home, including its original hero and sections.
- `/home-3`: original Home2, including its original hero and sections.

Both combined and public entry points share this mapping. Header Home links return to `/`. The footer preview selector offers all three. The PWA marketing-route allowlist includes both alternate routes. Production hosting must also serve the SPA entry for `/home-2` and `/home-3`.

## Original mark

`public/small_logo.png` is the original 2000 x 1200 transparent raster source already in the project. Its alpha boundary was traced into three closed contours. The trace uses 1.25px simplification at source resolution, retaining 699 vertices. The viewBox retains the original proportions, cropping only transparent space. `public/brand/glow-infinity.svg` is the standalone vector; `src/assets/glow-infinity-paths.js` provides the same contours to React.

Browser raster comparison measured 99.515% filled-silhouette intersection-over-union against the original PNG. This is an asset trace, not an artist-drawn replacement or a new generic infinity shape.

## Motion

InfinityLogo uses the actual contour paths for both the static fill and animated strokes. Each path is normalized with pathLength=1000; a 75/925 dash pattern travels a complete outline in 16 seconds, linearly and continuously. Desktop adds a restrained blurred duplicate; mobile omits that duplicate. The animation pauses outside the viewport. Reduced motion shows the complete static mark without travelling highlights.

MainHero uses existing Framer Motion entrance transitions (12px movement, 650ms duration, small stagger). The reusable primary CTA uses a local 480ms timing override; existing Login buttons retain their 650ms timing. The exact supplied description is used. CTAs route to `/contact` and `/services`.

No backend, authentication or database changes are part of this migration. Existing lower homepage sections retain their original design; this task replaces the main hero rather than redesigning those sections.
