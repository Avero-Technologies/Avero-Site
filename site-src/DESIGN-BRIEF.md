# Avero Technologies: Design Brief v3

Prepared Dec 17, 2026. Audience: whoever builds the v3 site.
Goal: a site that reads as an established engineering and security firm with weight, the way Palantir, Anduril, Stripe and Trail of Bits do. It should not look like a SaaS template or a DevOps tool.

Founder feedback we are answering: "too simple, too cheap, too generic, not a professional company site." The hero was "only a CI/CD diagram" and looked like a tool, not a company.

---

## 1. Findings table

Sources: live pages read Dec 2026 (Wiz, CrowdStrike, Thoughtworks, Trail of Bits, Palo Alto, Accenture Security, IBM Security, Linear, Vercel, Cloudflare, Shield AI), Stripe's engineering post on its globe, and Awwwards listings (NEVERHACK, Cyera AI Guardian, Oryzo AI, Lightship). Palantir and Anduril render client side and could not be text-fetched, so those rows come from their published identity notes (Anduril: Helvetica Now, black and white only, color comes from product imagery) plus known site behavior.

| Site | Hero concept | Type / color | Credibility device | Signature technique | Why it feels expensive |
|---|---|---|---|---|---|
| palantir.com | Full-bleed cinematic film or still, one short line of type | Black and white, own grotesk, no accent | Named programs, government partners, little else | Hard cuts between full-viewport sections, very little UI chrome | Restraint. Nothing explains itself, so it feels powerful |
| anduril.com | Full-screen product cinematography (aircraft, towers, subsea) | Helvetica Now, black and white; color only from product | Named platforms (Lattice, Fury), mission statement | Huge product names as typographic objects, slow video | Treats products as heroes, with editorial pacing |
| shield.ai | News-led hero ("X-BAT: Full Speed Ahead") with large aircraft imagery | Dark, condensed display | Concrete milestones ("prototype in one year"), named facilities, pilot testimonial | Announcement banner, "What we build" product cards, careers block with a real person | Specific facts instead of adjectives |
| stripe.com | Animated mesh gradient plus WebGL dot globe (60k Fibonacci dots, Bezier arcs) | Söhne, white base, saturated gradient | Scale numbers, enterprise logos | Globe rotates on scroll and pauses offscreen; antialias off for 60fps | Craft in details: custom shaders, perfect spacing |
| cloudflare.com | Network-scale message, "330+ cities" | Orange accent on white and dark | Network size as proof | Live network map, scale counters | Numbers that only a large network can claim |
| crowdstrike.com | Announcement hero with looping video, gradient banner | Red accent on black, bold sans | MITRE 100%, Gartner MQ, footnoted metrics, Fortune 500 wall | Tabbed platform modules with 3 big stats each | Every claim footnoted with methodology |
| wiz.io | Big two-line headline "Protect Everything You Build and Run" plus demo form | Bold blue and white, playful 3D | 65% of Fortune 100, G2 counts, analyst badges, named CISOs | Tabs, carousels, product shots | Volume of real social proof |
| paloaltonetworks.com | "Ask. Remediate. Optimize." triad headline | Orange accent, dark sections | 75K customers, analyst awards, Unit 42 stats | "Under Attack?" utility link, tabbed platforms | Utility nav for incident response feels like a real security firm |
| thoughtworks.com | Eyebrow plus outcome headline "Change the economics of how your business runs" | Editorial, warm color blocks | Client logos, 3 case teasers with hard metrics (429% ROI), Tech Radar | Rebuild / Rewire / Reimagine triad, "Bring us your challenge" CTA | Consulting voice, outcome numbers, own research product |
| accenture.com/security | "Cybersecurity consulting" plus full-width illustration | Purple accent, big type | Analyst rankings, partner wall, named regional leaders with photos | Leaders section, careers close | People are visible and accountable |
| ibm.com/security | Abstract 3D render (gradient geometry), no stock people | IBM Plex, blue to purple | Named research series (X-Force, Cost of a Data Breach) | Abstract 3D art per section and per report card | Owned research gives authority |
| trailofbits.com | Plain headline "Solving Difficult Security Problems," no hype | Clean, light and dark illustration | Counters: 1001 publications, 669 audits, 200+ repos, since 2012 | Searchable library of public work, featured field report | Honest, verifiable proof. Work is shown, not claimed |
| linear.app | Tight headline, product UI under glass | Inter Display, near-black, soft glow gradients | 50,000+ customers, named quotes | Very tight type, micro-animated UI, hairline borders | Obsessive spacing and type rhythm |
| vercel.com | Statement positioning ("the agentic infrastructure company") | Geist, pure black and white | Open source download counts, SOC 2 / ISO / HIPAA | Grid lines and a precise layout system | Typography and grid discipline, mono used sparingly |
| NEVERHACK (Awwwards SOTD Jun 2025, cybersecurity) | 3D hero visual, glitch interaction | #0E0E0E and #FFF only | Office map, offers, timeline | Page transitions, scroll-driven cards, animated use-case menu | Two colors only, motion carries the brand |
| Cyera AI Guardian (SOTD Nov 2026, Active Theory) | Pilot a vessel through 3 "AI security planets" | Deep purples #441363 / #6D2D93 | Product capabilities as games | Scroll-driven WebGL world, Animations score 8.8 | Security explained as a world, not a diagram |
| Oryzo AI (Lusion, SOTM Apr 2026) | Cinematic product story | #100904 near-black plus #FF8539 orange | n/a | Three.js + GSAP, 3D to 2D to 3D transitions, interactive footer particles | Warm near-black plus one hot accent; storytelling |
| Lightship (Locomotive, SOTD) | Full-bleed photo hero, fullscreen menu | #29525E teal plus #FA5C40 orange | Product facts | Scroll navigation, fullscreen menu | Two-color brand discipline |

---

## 2. The 10 patterns that separate premium company sites from templates

1. **The hero sells the company's role in the world, not a feature.** Anduril shows the machine in the sky. Stripe shows the planet moving money. Nobody leads with a pipeline diagram. The hero answers "what kind of company is this, and how big is its job?"
2. **Type is the main graphic.** Display sizes of 96 to 200px on desktop, tight tracking (-0.03 to -0.05em), 2 to 6 word headlines. Premium sites have fewer words at much bigger sizes.
3. **Pacing changes between sections.** They switch from dark to light, from full-bleed to an editorial column, from a dense index to one huge sentence. Templates keep the same density everywhere, and that sameness is what reads as cheap.
4. **Proof is specific and checkable.** Trail of Bits counts audits, Shield AI names facilities, CrowdStrike footnotes its metrics. Real numbers with dates and methods beat "trusted by leading companies."
5. **People are visible.** Accenture shows named regional leaders, Shield AI shows a named pilot, Thoughtworks shows a careers callout. A company has faces, a city and a founding year.
6. **They own an idea or a publication.** Thoughtworks has the Tech Radar, IBM has Cost of a Data Breach, Trail of Bits has its public audit library, CrowdStrike has Adversary Universe. Insights are a product with a name, not a blog grid.
7. **One signature motion system, used everywhere.** Stripe's globe, Lusion's 3D-to-2D transitions, NEVERHACK's glitch. Each site picks one motion idea and repeats it on purpose. It does not stack ten unrelated effects.
8. **Restrained color with a single hot accent.** Black and white (Palantir, Anduril, Vercel, NEVERHACK), or warm near-black plus one hot color (Oryzo, CrowdStrike red, Palo Alto orange). The accent is rare, so it reads as a signal.
9. **Hairline structure.** 1px rules, visible grid columns, index numbers (01, 02), and tabular figures make the page feel engineered. Shadows and rounded "cards in cards" make it feel like a template.
10. **Enterprise utility nav.** Mega menu with descriptions, an "Under attack?" or "Incident response" link, Careers, Insights and Contact always reachable. A real firm has these. A landing page does not.

---

## 3. Art direction: "BASTION"

**Idea in one line:** quiet strength. A firm that builds the walls, keeps the lights on, and does not need to shout. Think of an architectural monograph crossed with a defense contractor annual report.

**Mood words:** monolithic, calm, precise, warm-dark, engineered, editorial, inevitable.
**Not:** neon hacker, matrix rain, dashboard, startup gradient, navy plus electric blue.

### 3.1 Color system

| Token | Hex | Use |
|---|---|---|
| `--obsidian` | `#0A0A0B` | Primary dark background (hero, services, global, footer) |
| `--basalt` | `#131315` | Raised dark surfaces, mega menu |
| `--slate` | `#1E1F22` | Hairlines on dark (use at 100%), dark card fills |
| `--ash` | `#8A8780` | Secondary text on both themes, captions |
| `--bone` | `#E9E5DC` | Primary light section background (warm, not pure white) |
| `--paper` | `#F5F3EE` | Lightest surface, article pages |
| `--ink` | `#111111` | Text on light |
| `--signal` | `#FF5A1F` | THE accent. Ember orange. At most 1 to 3 uses per viewport: a key word, the live node, a CTA hover, the threat particle |
| `--signal-deep` | `#C2410C` | Signal on light backgrounds (contrast safe) |
| `--glacier` | `#A9C4CF` | Cool secondary for data lines and globe arcs only, at 40 to 70% opacity. Never for buttons or text blocks |

Rules:
- Sections alternate on purpose: dark, dark, light, dark, light, light, dark... (see blueprint). At least 3 light sections on the homepage. This alone kills the "dark navy template" look.
- No blue UI anywhere. No gradients on buttons. One radial glow allowed: a very soft signal glow (6% opacity) behind the hero object.
- Text on obsidian: `#F2EFE8` (warm white), never `#FFFFFF`.
- Film grain overlay on dark sections: an SVG `feTurbulence` noise at 4 to 6% opacity, `mix-blend-mode: overlay`. It gives depth for free.

### 3.2 Typography

| Role | Google Font | Premium fallback (if licensed later) | Settings |
|---|---|---|---|
| Display | **Inter Tight** 500 / 600 | Söhne, Neue Haas Grotesk Display, Helvetica Now Display | `clamp(56px, 9vw, 168px)`, line-height 0.92, tracking -0.045em |
| Editorial accent | **Instrument Serif** italic 400 | GT Super, Editorial New | ONE word or phrase per headline at most, same size as display. Example: "Security that *holds.*" |
| Text | **Inter Tight** 400 / **Geist** 400 | Söhne Buch | 17 to 19px body, 1.55 line-height, max 64ch |
| Labels / data | **JetBrains Mono** 500 | Söhne Mono, Berkeley Mono | 11 to 12px, uppercase, tracking +0.08em. Only for eyebrows, index numbers, coordinates, table headers. Never paragraphs |

Type scale (desktop): 168 / 112 / 72 / 48 / 32 / 22 / 18 / 15 / 12. Mobile: 56 / 44 / 34 / 28 / 22 / 18 / 16 / 14 / 11.
Use `font-variant-numeric: tabular-nums` on every number.
Load with: `https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&family=Instrument+Serif:ital@1&family=JetBrains+Mono:wght@500&display=swap` (families verified).

### 3.3 Grid

- 12 columns, 24px gutters, 64px outer margin desktop, 20px mobile. Max content 1440px. Full-bleed sections ignore the max width.
- Visible grid: on dark sections draw 1px vertical column lines in `--slate` at 50% opacity, behind content (Vercel style). On light sections use horizontal rules only.
- Asymmetry: headlines start at column 1 and span 9 to 10. Body text sits at columns 7 to 12. Avoid centered layouts except the one closing CTA.
- Vertical rhythm: section padding 160px desktop and 96px mobile. Big sections can be 100vh or pinned for 200 to 300vh.

### 3.4 Iconography

- No icon library grid (no Lucide rows of shields and clouds). Icons are rare.
- Instead, each of the 6 practices gets a **custom geometric glyph** drawn in SVG on a 48px grid with a 1.25px stroke: Security = nested chevrons closing, DevSecOps = a loop with a gate, DevOps = two interlocked arcs, Compliance = a stacked ledger, Reliability = a sine wave clamped between two rails, Cloud = a lattice of 3 points. Glyphs animate their stroke (draw on) once when entering view.
- Index numbers (01 to 06) in mono act as "icons" in lists.

### 3.5 Imagery without stock photos

1. **WebGL hero object** (see section 4). It is the brand's signature, reused small in the footer and on the 404 page.
2. **Generative "strata" art** per practice. A shared GLSL or canvas2D shader renders layered contour lines (topographic style), with a different seed and density per service. They are used as full-bleed headers on service pages and as thumbnails. They come from one system, so they look commissioned.
3. **Dot-matrix world map** (SVG, 2px dots on a hex grid) for global presence, with Islamabad lit in signal.
4. **Real team photography later.** Until it exists, use duotone (obsidian and bone) portraits shot on a phone against a plain wall, or leave careers and about text-led with big typography. Never stock.
5. **Diagrams** only inside inner pages and articles, drawn in the same hairline style. A CI/CD diagram can live on the DevSecOps page, never on the homepage hero.

### 3.6 Motion language

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` (expo out) | Reveals, page entries |
| `--ease-inout` | `cubic-bezier(0.65, 0, 0.35, 1)` | Camera moves, pinned transitions |
| `--ease-snap` | `cubic-bezier(0.2, 0, 0, 1)` | Hovers, menus |
| Durations | 180ms hover, 420ms UI, 900ms headline reveal, 1400ms hero intro | |
| Stagger | 60ms per line, 25ms per character for short headings only | |

Moments:
- **Headline reveal:** lines rise 100% from an overflow-hidden mask with a slight skewY(4deg) that settles to 0. Use GSAP SplitText (free since 3.13).
- **Scroll is the narrative:** 3 pinned moments only on the homepage (hero shield assembly, practices strata, how we work). Everything else is simple reveal-on-enter. Do not pin everything.
- **Smooth scroll:** Lenis, `lerp: 0.1`. Disable on touch.
- **Cursor:** native cursor kept. On interactive WebGL areas show a small 8px signal ring that follows with `lerp 0.15`. No cursor blobs on text.
- **Counters:** count up once, 1200ms, expo out, tabular figures.
- **Page transitions:** a full-screen obsidian panel wipes up (600ms), the next page headline reveals. If using a multi-page static site, apply it on `pageshow` with the View Transitions API and fall back to a fade.
- **Reduced motion:** `prefers-reduced-motion` gets a static rendered frame of the hero, no pins, and fades only.

---

## 4. Hero concepts

Both concepts represent the company (protection, resilience, global scale, trust). Neither shows a tool.

Headline for both (pick one):
- "We build systems that *hold.*"
- "Security and scale, engineered to *last.*"
- "Built to withstand."

Subline: "Avero is a security and infrastructure engineering firm. We secure, automate, audit and scale the platforms companies run on. Islamabad based, working worldwide."
CTAs: "Start a conversation" (solid bone button) and "See what we do" (text link with arrow).
Under the fold edge: a mono ticker row: `ISLAMABAD 33.68°N 73.04°E · LOCAL TIME 14:32 PKT · SERVING CLIENTS IN 4 CONTINENTS` (only if true; otherwise "SERVING CLIENTS WORLDWIDE").

### Option A: "The Perimeter" (globe plus forming shield), recommended

**What it looks like.** A dark globe made of roughly 24,000 warm-white dots (Fibonacci sphere, land only) sits right of center, with about 45% of it below the fold, so it feels huge. Islamabad is a pulsing signal-orange node. Thin glacier-colored arcs travel from Islamabad to client regions (Gulf, Europe, UK, North America, Australia). Around the globe, a transparent geodesic shell (icosahedron, detail 3) appears with fresnel edges. Its faces are almost invisible, and its edges catch light like glass.

**Intro (load, 1.4s).** Dots fade in from the center outward by latitude. The globe rotates slowly (0.04 rad/s). The headline reveals line by line on the left.

**Scroll story (pin 250vh).**
1. 0 to 30%: camera dolly-in 15%. Arcs draw (drawRange 0 to full over 2.5s each, staggered).
2. 30 to 60%: small signal-red particles (threats) stream in from off-screen toward the globe. When they hit the shell radius, the nearest shell face flashes (signal at 30% opacity, 300ms decay) and the particle is deflected or dissolves. Copy swaps to: "Every system has a perimeter. We make it hold."
3. 60 to 100%: the shell edges tighten and brighten, the globe rotates to center Islamabad, and the camera pulls back while the shell's silhouette resolves into the Avero mark outline (crossfade to an SVG mark overlay at the end). Unpin into the "Who we are" section.

**Interaction.** Pointer move tilts the globe up to 8 degrees (lerped). Hovering an arc endpoint shows a mono label ("EUROPE · 3 ENGAGEMENTS", only with real data, otherwise just the region).

**Implementation.**
- Three.js r170 as an ES module via an import map:
  ```html
  <script type="importmap">{"imports":{
    "three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js",
    "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>
  ```
  Addons used: `three/addons/postprocessing/EffectComposer.js`, `RenderPass.js`, `UnrealBloomPass.js`, `OutputPass.js` (all verified 200).
- Land mask: `https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json` plus `https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js` (both verified). Rasterize land to a 1024x512 offscreen canvas once, sample it per Fibonacci point, keep land points. Better: precompute the point list at build time into a `globe-points.bin` Float32Array to skip the runtime cost.
- Dots: one `THREE.Points` with a custom ShaderMaterial (round soft dot, size attenuation, per-point random phase for subtle twinkle, back-face dimming by `dot(normal, viewDir)`).
- Arcs: `CubicBezierCurve3` per route with control points lifted to 1.25 to 1.4 times the radius along the great circle. Use `TubeGeometry(curve, 64, 0.003, 6)` and animate `geometry.setDrawRange`.
- Shell: `IcosahedronGeometry(r*1.18, 3)` rendered twice: `EdgesGeometry` as `LineSegments` (bone, 18% opacity) plus faces with a fresnel ShaderMaterial (additive, max 8% opacity). Store face centers to find the hit face for the flash.
- Threat particles: a pool of 200 instanced points on straight paths. On hit, write face index and time into a small uniform array (16 slots) so the shader flashes them.
- Bloom: strength 0.6, radius 0.4, threshold 0.82, so only the signal node and flashes glow.
- Renderer: `antialias:false` (Stripe's finding), `setPixelRatio(Math.min(devicePixelRatio, 1.75))`, pause rendering when offscreen (IntersectionObserver), and when the tab is hidden.
- GSAP 3 + ScrollTrigger drive a single `progress` value (0 to 1) that the render loop reads:
  - `https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js`
  - `https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js`
  - `https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/SplitText.min.js`
  - (cdnjs alternative verified: `https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js` and `/3.12.5/ScrollTrigger.min.js`)
  ```js
  const state = { p: 0 };
  gsap.timeline({ scrollTrigger: { trigger: '#hero', start: 'top top', end: '+=250%', scrub: 0.8, pin: true } })
      .to(state, { p: 1, ease: 'none' });
  // in render loop: camera.position.z = lerp(4.2, 3.6, seg(state.p,0,.3)); threats.rate = seg(state.p,.3,.6); ...
  ```
- Smooth scroll: `https://cdn.jsdelivr.net/npm/lenis@1.3.4/dist/lenis.min.js` plus `lenis.css` (verified). Connect with `lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t*1000)); gsap.ticker.lagSmoothing(0);`.
- Fallbacks: no WebGL or reduced motion means a pre-rendered 2400px WebP of the final frame. Mobile below 768px uses 9,000 dots, no bloom, and no pin (the scroll story becomes 3 short stacked steps).
- Budget: under 180KB JS gzipped excluding three (three module about 170KB gz). LCP is the headline text, not the canvas.

### Option B: "Strata" (layered fortress that assembles into the mark)

**What it looks like.** A tall monolith in the center right, built from 6 stacked translucent slabs (thin boxes with beveled edges, glass-like with transmission, edges in bone hairline). Each slab is one layer of what Avero protects: Cloud, Network, Platform, Code, Identity, Data. Inside the gaps, fine particles flow upward like air through vents (resilience, live systems). Together the slabs form a fortress or tower silhouette that echoes the Avero "A" when seen from the front.

**Intro.** Slabs drop into place from above one by one (each 500ms, ease-inout, 120ms stagger) with a soft "settle" bounce of 2px. Then the particles start.

**Scroll story (pin 300vh, doubles as the "What we do" section).**
1. The camera orbits 25 degrees. The stack separates into an exploded view (the gap between slabs grows from 0.02 to 0.5 units).
2. Each slab in turn lights up with a signal edge. A left column shows the matching practice: "Cloud: architecture, migration, cost." "Code: DevSecOps, secure pipelines." "Data: compliance and audit."... Six steps, one per practice.
3. At the end the slabs collapse back together, rotate to the front view, and the silhouette becomes the Avero mark in bone. Text: "Six disciplines. One standard."

**Implementation.**
- Same import map (three@0.170.0). `RoundedBoxGeometry` from `three/addons/geometries/RoundedBoxGeometry.js`. `MeshPhysicalMaterial({ transmission:0.9, roughness:0.25, thickness:0.4, color:0x1E1F22 })` with a small `RoomEnvironment` (`three/addons/environments/RoomEnvironment.js`) through `PMREMGenerator` for reflections. No HDR download needed.
- Edges: `EdgesGeometry` line overlay per slab. Highlight by tweening line color to signal.
- Particles: 3,000 points with a curl-noise vertex shader (time uniform), clipped to the stack bounds.
- GSAP timeline with 6 labeled steps and `snap: { snapTo: 'labelsDirectional', duration: 0.5 }` so each practice rests cleanly.
- Mobile: render one still frame per step (pre-rendered WebP sequence of 7 frames) and crossfade.

**Choice.** Use **Option A** as the homepage hero (company scale, global, protection). Use Option B's strata as the pinned "What we do" section (section 4 below). The two then tell one story: we protect the perimeter, and we engineer every layer inside it. If only one WebGL scene fits the budget, do Option A, and build Strata as layered SVG with GSAP.

---

## 5. Homepage blueprint (13 sections)

Theme key: D = obsidian, L = bone.

| # | Section | Theme | Layout | Content | Signature animation |
|---|---|---|---|---|---|
| 0 | **Utility bar plus Nav** | D | 36px utility bar: "Incident? Talk to an engineer now →" left; Insights, Careers, Contact right. Main nav 72px: logo, Services (mega), Solutions (mega), Industries, Insights, Company; CTA "Start a conversation" | Mega menu: 2 columns of practices with one-line descriptions plus a featured insight card | Nav hides on scroll down and shows on scroll up. Background goes from transparent to blurred basalt after 80px. Mega menu panels slide 8px and fade in over 240ms |
| 1 | **Hero: The Perimeter** | D | Headline in columns 1 to 7, globe bleeding off the right and bottom | Headline, subline, 2 CTAs, mono coordinates ticker | Section 4 Option A, pinned 250vh |
| 2 | **Who we are (manifesto)** | D | One giant paragraph across 10 columns at 48 to 56px, plus a small mono label "01 / Who we are" | "Avero is an engineering firm for the parts of a business that cannot fail. We secure systems, automate delivery, prove compliance and keep platforms running at scale. Our engineers and QA team work as one unit, from Islamabad, for clients around the world." | Scroll-scrubbed word highlight: words go from ash to warm white as you scroll (opacity 0.25 to 1 per word, scrub) |
| 3 | **Facts strip** | D | 4 columns divided by hairlines, big numbers at 96px | Only true numbers: founding year, engineers plus QA count, countries served, engagements delivered, or certifications held (AWS, CKA, ISO 27001 LA...) | Count up once. A hairline draws left to right above each number (600ms) |
| 4 | **What we do: Strata** | D to L | Pinned 300vh. Left: practice list 01 to 06 with active state. Right: strata stack | Security, DevSecOps, DevOps and Platform, Compliance and Audit, Reliability and Scale, Cloud. Each: 1-line promise, 3 capabilities, link | Option B strata. At the end of the pin, the background crossfades from obsidian to bone (the "dawn" moment) |
| 5 | **Practices index** | L | Full-width editorial list, NOT cards. Each row: index, practice name at 72px, short line, arrow. 1px ink rules between rows | Same 6 practices, as links to service pages | On hover the row's name shifts 24px right, a strata thumbnail (generative art) follows the cursor inside the row, and the arrow rotates -45deg |
| 6 | **How we work** | L | Horizontal pinned scroll of 4 panels (each 70vw) | Assess → Design → Build and harden → Operate and prove. Each panel: big step number at 200px in outline type, 2 sentences, deliverables in mono list | Horizontal scroll via ScrollTrigger (`x: -(width - 100vw)`). A progress hairline fills along the top |
| 7 | **Selected work / outcomes** | D | Asymmetric: 1 large case (8 columns) plus 2 stacked small (4 columns) | Anonymized if needed ("Fintech, UAE"), but with real numbers: "Deploy time 45 min to 6 min," "SOC 2 Type II readiness in 11 weeks," "99.95% uptime through peak sale" | Image tiles are generative strata seeded per client. Hovering scales the art 1.04 and reveals the result metric |
| 8 | **Industries** | L | Typographic list in 2 columns: industry names at 48px with small mono descriptors | Fintech and payments, SaaS, Healthcare, E-commerce, Telecom, Public sector and NGOs, Startups scaling | Marquee-free. On hover the line underlines from the left and a one-line "what we solve" appears beneath |
| 9 | **Standards and stack (credibility)** | L | 2 rows: frameworks we audit against (ISO 27001, SOC 2, PCI DSS, HIPAA, GDPR, NIST CSF, CIS) as typographic badges in hairline boxes, and platform logos (AWS, Azure, GCP, Kubernetes, Terraform, GitHub, GitLab) in single-color ink | Wording: "Frameworks we work with" and "Platforms we engineer on." Never "partners" unless contracted | Slow, very calm marquee (60s loop) for the platform row only. Pauses on hover |
| 10 | **Insights (named publication)** | L | 1 featured article (7 columns, big title) plus 3 list items (5 columns) | Name the publication: "Avero Field Notes." Real posts: incident write-ups, audit checklists, cost case studies | Titles reveal by line. The featured art is a generative strata piece |
| 11 | **Global presence** | D | Full-bleed dot-matrix world map (SVG). Islamabad HQ card at left: address, local time live clock, hours of overlap with EU, UK, US East, Gulf | "Based in Islamabad. On your clock." Overlap bars per region | Dots light in a ripple outward from Islamabad. Arcs draw to the regions. The clock ticks live |
| 12 | **Careers teaser** | L | Split: left giant line "Engineers who care about the boring parts." Right: 3 open roles list plus a culture line | Open roles with location and type | Role rows slide in with a 60ms stagger. The arrow nudges on hover |
| 13 | **Contact CTA plus Footer** | D | Centered huge line "Tell us what must not fail." plus a 3-field inline form (name, work email, what you need) and a "Book a 30 min call" link. Footer: 5 columns, address, emails (hello@, security@), legal, a small version of the globe at the bottom edge | Real contact details, response promise ("We reply within one business day") | The footer globe slowly rotates (low-power: 4k dots, 30fps). The giant "AVERO" wordmark is cropped by the bottom of the viewport at 22vw |

Density rhythm check: huge (1), editorial (2), dense (3), pinned (4), list (5), horizontal (6), asymmetric (7), typographic (8), dense (9), editorial (10), full-bleed (11), split (12), centered (13). No two neighboring sections share a layout.

---

## 6. Inner page patterns

**Services hub (/services).** Dark hero with a large statement and the strata stack static at an angle. Then the practices index (section 5 pattern) at full size. Then a "How engagements work" 3-option strip (Assessment, Project, Embedded team). Then a CTA.

**Service detail (/services/devsecops etc.).** 
1. Hero: practice name at 168px, 1-line promise, generative strata art full-bleed behind (unique seed per practice). Breadcrumb in mono.
2. "The problem we solve": 2-column editorial text.
3. Capabilities: numbered list of 5 to 8 with hairline rules (not cards). Each opens an accordion with deliverables.
4. Approach: 4 steps, in a vertical timeline with a draw-on line.
5. Diagram moment: this is where the pipeline or architecture diagram lives, drawn in hairline SVG with an animated flow dash.
6. Outcomes: 3 metrics plus 1 short case.
7. Tools and frameworks: typographic list.
8. FAQ (5 questions, real ones).
9. Related insights (3). CTA.

**Solutions (/solutions).** Problem-led pages that cross practices: "SOC 2 in 90 days," "Cloud cost reduction," "Zero downtime migration," "Secure software supply chain," "Startup to scale platform." Each has a hero with a bold claim plus a "Who it's for / What you get / Timeline / Price model" table, and a 3-phase plan.

**Insights index (/insights, "Field Notes").** Light theme, editorial. A featured story big at the top. A filter bar (All, Security, DevSecOps, Compliance, Reliability, Cloud) in mono pills. Then a list layout (date, category, title at 32px, read time) rather than a 3-up card grid. Pagination with numbers.

**Article.** Paper background, 680px text column, Instrument Serif for pull quotes, Inter Tight body at 19px. A sticky table of contents at left on desktop. Code blocks in JetBrains Mono on basalt. Author block with name, role and photo. "Talk to the author" CTA at the end. A reading progress hairline in signal at the top.

**About (/company).** Manifesto hero ("We exist so that systems hold."). Founding story with year and city. Principles: 4 to 5 large numbered statements. Team: grid of real people (duotone) with role. If photos are not ready, show names, roles and a one-line specialty in a type-only grid. Certifications. Office in Islamabad (map plus address). Careers link.

**Contact (/contact).** Split layout: left a big line plus direct emails (hello@, security@ for disclosures, careers@) and the office with a live local time and overlap hours. Right: a form (name, work email, company, what you need [select: Security assessment, DevSecOps, DevOps, Compliance and audit, Reliability, Cloud, Other], budget range, timeline, message). Below: "What happens next" in 3 steps. A separate "Incident? Call or email now" band in signal-deep.

Also include: Careers page, Industries pages (simple template), Security / Responsible disclosure page (security.txt), Privacy, 404 (globe with "This route is outside our perimeter").

---

## 7. Copy style rules

**Voice:** calm, exact, senior. Like an engineer who has seen many outages and does not panic. Short sentences. Concrete nouns. Active verbs. British or US spelling, pick one (recommend US for global clients).

**Headline formulas:**
- Statement plus a turn: "Security that holds." / "Scale without the 3am pages."
- Verb plus object plus standard: "Ship fast. Pass audits. Sleep."
- Promise in client terms: "Your next audit, without the scramble."
- Plain fact: "Six disciplines. One standard."
- Keep headlines at 2 to 7 words. Sublines 1 to 2 sentences, under 30 words.

**Proof rules:** every number needs a context (what, when, for whom). No invented logos, ratings, awards or "trusted by 500+ companies." If a client is under NDA, say "Fintech, UAE" plus the real result.

**Punctuation rules (hard):**
- NO em dashes (—) and NO en dashes (–) used as punctuation anywhere in the site copy. Use a period, a comma, a colon or parentheses instead.
- Number ranges: write "9 to 5" or "2024 to 2026," not "9–5."
- No chains of hyphenated compounds ("best-in-class end-to-end cloud-native"). Max one hyphenated compound per sentence.
- No exclamation marks. No ellipses.
- Arrows (→) are allowed only in links and CTAs.

**Banned phrases:** cutting-edge, state-of-the-art, best-in-class, world-class, next-gen, revolutionary, seamless, synergy, leverage (as a verb), robust solutions, holistic, one-stop shop, unlock, empower, elevate, supercharge, game-changer, in today's digital landscape, peace of mind, we are passionate about, tailored solutions, end-to-end (unless literal), 24/7 (unless you staff it), military-grade, unhackable, guaranteed security, AI-powered (unless it truly is).

**Titles:** the team uses role titles such as "Senior DevOps and DevSecOps Engineer." Do not use "Solution Architect" in copy.

**Mono text budget:** at most 1 mono label per section plus data tables. Body copy is never mono.

---

## 8. Anti-patterns to avoid (what made v2 look cheap)

1. **Dark navy plus one electric blue accent.** This is the most generic "cyber" palette there is. Replace it with warm obsidian and bone plus ember signal, and alternate light and dark sections.
2. **A dashboard, terminal or CI/CD mock as the hero.** It frames Avero as a tool vendor. The hero must show the company's role (protecting, holding, global). Diagrams go on service pages.
3. **Grids of identical cards** (6 services as 3x2 icon cards with the same height and the same text length). Use editorial lists, pinned stories and asymmetric layouts instead.
4. **Small headings.** H1 below 72px and H2 below 48px on desktop read as a template. Go to 120 to 168px for the hero and 72 to 112px for section openers.
5. **Too much monospace.** Mono everywhere says "developer side project." Limit it to labels and data.
6. **Same density everywhere.** Every section at 50% text, 50% visual, the same padding and the same card. Vary scale, theme, width and pace (see the rhythm check in section 5).
7. **Glow everything.** Neon borders, glassmorphism cards, gradient text. Allow one soft glow in the hero only.
8. **Generic icons** (Lucide shield, cloud, lock). Use the 6 custom glyphs or none.
9. **Fake or vague proof.** Placeholder logos, "99.99%" without context, stock testimonials. Show fewer but real facts.
10. **Effects soup.** Particles plus a cursor blob plus a marquee plus tilt cards plus typewriter text. Choose the one system (globe, shield, strata) and repeat it.
11. **Missing company basics.** No careers, no address, no people, no insights, no security disclosure page. These are what make it a company.
12. **Centered everything.** Use left-aligned asymmetric editorial layouts. Center only the final CTA.
13. **Typewriter or "hacker" text effects and matrix code rain.** These are cheap genre signals.
14. **Huge paragraphs at small size.** Copy should be short and large, with detail moved to inner pages.

---

### Verified CDN list (HTTP 200 checked Dec 17, 2026)
- three r170: `https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js` (cdnjs: `https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js`)
- three addons: `https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/` (EffectComposer, RenderPass, UnrealBloomPass, OutputPass, OrbitControls, SVGLoader, TextGeometry checked)
- GSAP 3.13.0: `https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js`, `.../ScrollTrigger.min.js`, `.../SplitText.min.js`
- GSAP 3.12.5 on cdnjs: `https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js`, `.../ScrollTrigger.min.js`
- Lenis 1.3.4: `https://cdn.jsdelivr.net/npm/lenis@1.3.4/dist/lenis.min.js`, `.../lenis.css`
- world-atlas 2.0.2 land: `https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json`
- topojson-client 3.1.0: `https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js`
- Google Fonts families verified: Inter Tight, Instrument Serif, JetBrains Mono, Geist

Notes: the newest releases (three 0.187.0, gsap 3.15.1, lenis 1.3.31) exist, but the brief pins older, widely used versions on purpose. `RoundedBoxGeometry.js` and `RoomEnvironment.js` were also checked (200).
