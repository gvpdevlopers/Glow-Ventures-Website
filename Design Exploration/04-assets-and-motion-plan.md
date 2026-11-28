# Asset shortlist and animation plan

Research checked 28 November 2026 · Reference selection only; no assets integrated

## Asset decisions

| Candidate | Intended role | Format / weight evidence | Rights and status | Recommendation |
| --- | --- | --- | --- | --- |
| Original three-ribbon sculpture | Home hero and restrained crops on other pages | Concept image only; no existing GLB behind the generated render | Original visual proposal; no model purchase required if later built procedurally. Any chosen rendering library still has its own license | Preferred identity; geometry/material feasibility to be tested only after development authorization |
| [Vinish Ribbon Loop](https://vinish.dev/free-3d-models/abstract-shapes) | Downloadable alternative to custom geometry | Publisher lists GLB, 283KB, 14,400 triangles; [direct GLB](https://vinish-models.pages.dev/abstract-shapes/ribbon.glb) | Publisher states CC BY 4.0 and commercial use with attribution. Credit creator, link license and identify changes; reconfirm artifact terms before use | Reference alternative; different single-loop silhouette, not an exact match for the three-loop hero |
| Vinish Moebius Strip / Trefoil Knot, same collection | Alternative abstract directions | Publisher supplies GLB/glTF/OBJ/STL; collection spans 65–757KB per model | Same collection license statement; per-file review still required | Secondary options; avoid plinth/extra geometry if it distracts from coordination story |
| [Sketchfab ribbon by deokpal](https://sketchfab.com/3d-models/ribbon-7bd3f139c8684d719084944ea9b5b518) | Additional silhouette reference | Search listing identifies a downloadable model; actual download/size not inspected | Search listing says CC Attribution; detail fetch returned 403. Exact license/version and commercial permissions NOT independently verified | Hold; not cleared for production use |
| Actual Glow logo | Header/footer | References/Logo.png, original asset 866×288 PNG | User's existing brand asset; no redesign proposed | Reuse original, preserve proportions and clear space |
| Published client marks | Client strip | Twelve PNG references in References/client-logos; source manifest retained | User authorized reuse from live site. Publication is not independent proof of third-party trademark permission | Retain source record, final business approval and proper names; do not invent full-color variants |
| Original coordination line diagram | Problem section | Proposed vector linework; no file/code created | Custom design idea | Four paths to one; label it conceptually, not as real analytics |
| [Lucide](https://lucide.dev/license) | Small arrows/menu/form utilities only | SVG icon library; no package installed | ISC, with required copyright/permission notices; some icons derive from Feather | Preferred concise icon language; use sparingly |
| [Inter](https://rsms.me/inter/) | Display and body | Family supports variable weights/optical sizing | Official site links SIL OFL 1.1; preserve license when distributing | Continuity with dashboard; proposed font delivery, not installed |

Publisher triangle counts/sizes are researched listings, not measurements of a chosen production model. The downloaded reference GLB, if present in References/models, is not optimized, integrated or visually accepted. No asset has been cleared merely because it is advertised “free.”

## Model treatment

Prefer one original sculpture rather than unrelated free models across the site. Material brief: broad ribbon surfaces, satin silver with controlled reflections, chalk-white face, dark slate face, soft contact shadow. Keep geometry legible and avoid self-intersections, excessive glass/transmission or a mechanical toy appearance. Camera should produce the approved image's broad interconnected silhouette rather than an ordinary torus knot.

Concept preview is not a downloadable GLB. A future custom model would require mesh construction, art-direction review and a real static fallback render. Alternative downloaded GLB may be faster but changes the silhouette and requires attribution. Neither path is approved for development yet.

## Proposed motion storyboard

| Element | Trigger / sequence | Proposed timing | Mobile / reduced-motion alternative |
| --- | --- | --- | --- |
| Header | Quiet entrance, no delayed access to links | 200–300ms | Immediate stable header |
| Hero title | Three phrases already readable; small opacity/position settlement | 400–600ms total | Fully visible, no translation |
| Four disciplines | Enter one at a time, then all remain | 80–100ms stagger, finish under 700ms | All labels visible, wrap naturally |
| Ribbon | Very slow partial rotation, gentle pointer response, small scroll turn | Rotation cycle at least 30–45s; pointer influence roughly 3–5° | Static render; no essential control hidden in 3D |
| Tagline | One scroll-triggered line/word reveal, no competing art | 500–700ms once | Whole statement visible; no pin |
| Client strip | Resting monochrome, contrast/color on hover when approved colored asset exists | 150–200ms | Static marks; focus state if linked; no endless marquee |
| Problem diagram | Four lines visually join a shared direction | 500–700ms once | Completed static diagram |
| Service row | Color/rule emphasis and slight arrow movement | 150–200ms | Stable link/tap target; no hover-only information |
| Process | Discover → Strategize → Execute → Improve; one primary step in desktop stage | Approximately one comfortable viewport of scroll per step; natural escape/end | All four steps in normal vertical document flow |
| Why Glow | Emphasis follows easier → predictable → less stressful → fun | Gentle sequential emphasis, no additional pin | All supplied benefits visible |
| Figures | One count-up; final values remain | 800–1000ms maximum | Final values immediately; accessible static labels |
| Page transitions | Brief opacity settlement only | 150–220ms | Immediate navigation |

These are proposed interaction behaviors, not implemented or tested animations. Review the flow first. Pinned process must have a clear start/end, no focus loss, no content skipped by keyboard, and no scroll-jacking. Do not force a reader to watch timed animations to reach the next section.

## Tool possibilities — no installation or architecture commitment

GSAP/ScrollTrigger could support the desktop process sequence; [GSAP's official pricing page](https://gsap.com/pricing/) currently states the library is free. This does not replace a future review of applicable license terms. Motion is an alternative for subtle UI transitions and its [reduced-motion guidance](https://motion.dev/docs/react-use-reduced-motion) supports adapting movement to user preference. Choose one suitable motion approach later, not both by default.

Three.js is a possible future renderer for the custom sculpture; its [official license](https://github.com/mrdoob/three.js/blob/dev/LICENSE) is MIT. React Three Fiber/Drei are options, not requirements. No technology is being integrated during this phase.

## Performance targets to evaluate later

- Initial meaningful content must not depend on 3D loading. Proposed static hero image target: 100–200KB with sufficient visual quality.
- Proposed model budget: preferably below 500KB compressed and below roughly 30k triangles for this simple sculpture; values are targets, not validated delivery metrics.
- No external HDR or heavy texture set unless a later test demonstrates visual need and acceptable cost. Prefer baked/static lighting where suitable.
- Render only while visible and the page is active; mobile/save-data/reduced-motion default to static art. Quality should degrade gracefully when WebGL is absent.
- Keep all copy and CTAs as accessible real text in the eventual page, not in a canvas or generated screenshot.
- No synthetic scores or promises of current smoothness. Browser/device/keyboard/accessibility testing begins only after implementation is separately authorized.

## Reference sources

- Existing public site and client strip: https://www.glowventures.org/
- Existing dashboard: visual reference only, no changes or migration.
- Download provenance: References/website-asset-sources.json.
- Original generated hero concept: References/00-original-hero-concept.png.
- The four review mockups: Mockups/.
