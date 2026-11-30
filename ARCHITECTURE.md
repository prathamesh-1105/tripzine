# Atelier Voyage — Intelligent Travel Album Designer
## System Architecture & Step 1 Foundation Specification

### 1. Product Vision & Philosophy
**Atelier Voyage** is an intelligent travel monograph creation studio designed to bridge the roles of a travel photographer, photo editor, and editorial art director.
Unlike generic SaaS photobook creators that crowd pages into dense geometric mosaics, Atelier Voyage emphasizes:
- Editorial restraint (curated whitespace, asymmetric focal weight, golden-ratio rhythm)
- Destination-aware design (custom color tokens, serif typography pairings, and layout rules tailored to geographical atmosphere)
- Non-destructive curation (original photos are never deleted; duplicate candidates are soft-excluded with instant user restore capabilities)
- Genuine technical intelligence (strict separation between exact cryptographic SHA-256 byte hashing and perceptual similarity/burst clustering)
- Physical print integrity (physical page dimensions in inches/mm, 300 DPI calculations, calibrated bleed, gutter safety, and spine thickness)

---

### 2. Core Architecture Modules

The codebase is organized into cleanly decoupled, strictly typed modules in `src/core/`:

```
src/core/
├── types/
│   ├── theme.ts          # Destination theme specifications, tokens, and layout preferences
│   ├── export.ts         # Physical print dimensions (inches, mm, pt, 300 DPI), bleed & spine models
│   ├── curation.ts       # Exact vs perceptual fingerprints, quality metrics, duplicate clusters
│   ├── layout.ts         # Editorial spread blueprints, page slots, and bounding boxes
│   ├── album.ts          # Complete project document model, cover config, and input schemas
│   └── index.ts          # Unified core exports
│
├── modules/
│   ├── destinationThemeEngine/
│   │   ├── themes.ts     # Archetypes: Coastal, Parisian Romance, Mountain, Heritage, Minimalist
│   │   ├── resolver.ts   # Dynamic destination keyword parser & theme synthesizer
│   │   └── index.ts
│   │
│   ├── photoFingerprinting/
│   │   ├── index.ts      # Web Crypto SHA-256 exact byte hashing & perceptual hash interfaces
│   │
│   ├── duplicateDetection/
│   │   ├── index.ts      # Non-destructive soft-exclusion & manual user override methods
│   │
│   ├── imageQualityAssessment/
│   │   ├── index.ts      # 300 DPI resolution adequacy, megapixel grading & sharpness heuristic contracts
│   │
│   ├── photoUnderstanding/
│   │   ├── index.ts      # EXIF extraction contracts, dominant palette & scene classification
│   │
│   ├── photoCuration/
│   │   ├── index.ts      # Curation stats, chronological narrative sequencing & inclusion filtering
│   │
│   ├── collageLayoutEngine/
│   │   ├── index.ts      # Editorial blueprints (full-bleed, diptych, triptych, quadrants) & initial spread synthesizer
│   │
│   ├── albumEditor/
│   │   ├── index.ts      # Immutable state mutations: layout switching, photo slotting, theme updates
│   │
│   └── printExportEngine/
│       ├── index.ts      # 8x8", 10x10", 8.5x11", 11x8.5" physical specs, bleed, and dynamic spine thickness calculator
│
└── storage/
    ├── photoBlobStore.ts # IndexedDB binary store for raw photo blobs and thumbnail caches
    └── projectStore.ts   # Persistent metadata store with sample demonstration projects
```

---

### 3. Step 2 Architecture: Photo Ingestion, Duplicate Intelligence & Quality Engine

#### A. Dual-Layer Storage Strategy
To guarantee performance and avoid `localStorage` 5MB quota exhaustion:
1. **Metadata Store (`localStorage`):** Stores project document JSON (page layouts, curation decisions, filenames, dimensions, hashes, and audit history).
2. **Binary Media Store (`IndexedDB`):** Database `atelier_voyage_media_v1` with object store `photo_blobs`. Stores full-resolution raw `Blob`s and compressed thumbnail `Blob`s indexed by `photoId`. Managed via `photoBlobStore.ts` with transient object URL generation and disposal.

#### B. Exact Cryptographic Hashing vs Perceptual Hashing
1. **Exact Byte Hashing (SHA-256):**
   - Utilizes `crypto.subtle.digest('SHA-256', arrayBuffer)` directly on file bytes.
   - Computes deterministic hexadecimal digests independent of file names.
   - Detects byte-identical duplicates with 100% precision.
2. **Perceptual Difference Hashing (64-bit dHash):**
   - Resizes decoded images to a standardized 9×8 grayscale canvas (72 pixels).
   - Computes horizontal gradients between adjacent pixels: `P[x] > P[x+1]` produces bit 1, else bit 0.
   - Produces a 64-bit binary string (16 hexadecimal characters).
   - Invariant to aspect ratio stretching, compression artifacts, and minor luminance shifts.
3. **Similarity Distance Metric:**
   - Evaluated using Hamming distance (count of bit positions in which two hashes differ).
   - Distance 0: Bit-identical perceptual hash (visually identical image or direct re-export).
   - Distance 1–5: *Likely visual duplicate* (>= 92.2% visual similarity, burst shot, or recompression).
   - Distance 6–12: *Similar photograph* (>= 81.25% visual similarity, alternate pose or scene angle; flagged as `awaiting-review`).
   - Distance > 12: *Unique photograph* (distinct composition).

#### C. Non-Destructive Curation & Reversible Decisions
- Original photos are **never deleted or truncated** during automatic curation.
- Exact duplicates and inferior near-duplicates are flagged with `soft-excluded` status with an audit record (e.g. `exact-duplicate-of-${id}` or `near-duplicate-inferior-sharpness`).
- Similar photos requiring user scrutiny are classified with status `awaiting-review` and remain included until reviewed.
- Users can restore any soft-excluded image to the active album with a single click, or designate any candidate as the cluster's preferred representative.

#### D. Measurable Image Quality Assessment
1. **Physical Print PPI Calculation:**
   - Evaluates source pixel width/height against project physical trim dimensions (e.g. 10×10 inches).
   - `effectivePrintPpi = min(pixelWidth / printWidthInches, pixelHeight / printHeightInches)`.
   - Resolution adequacy:
     - `adequate` (≥ 300 PPI): Full commercial offset/fine-art archival print quality.
     - `acceptable` (150–299 PPI): Suitable for digital press books; slight soft warning.
     - `low-warning` (< 150 PPI): Pixelation risk warning at selected print dimensions.
2. **Discrete 3×3 Laplacian Edge Sharpness:**
   - Convolves 8-bit luminance with kernel `[[0, 1, 0], [1, -4, 1], [0, 1, 0]]`.
   - Computes the statistical variance of the Laplacian response across all pixels: higher variance indicates sharp high-frequency edges, while lower variance corresponds to blur or flat fields.
3. **Exposure & Clipping Warnings:**
   - Computes mean luminance and percentage of pixels clipped at extreme shadows (< 5/255) and extreme highlights (> 250/255).

---

### 4. Step 3 Architecture: Intelligent Destination-Aware Design Engine

#### A. Geographic Category Classifier (`categories.ts`)
- Normalizes destination queries and infers architectural categories: `coastal`, `city`, `mountain`, `heritage`, `countryside`, `tropical`, `desert`, `arctic-glacial`, and `general-travel`.
- Provides confidence scoring ($0.95$ for direct city matches, $0.85$ for geographic features, $0.50$ for general travel fallback).

#### B. Travel Mood & Personality Matrix (`moods.ts`)
- Configures 8 bespoke aesthetic directions: `minimal-editorial`, `cinematic-travel`, `romantic`, `warm-nostalgic`, `contemporary`, `scrapbook`, `fine-art`, and `playful-adventure`.
- Controls display serif and body sans pairings, title letterspacing, whitespace ratio, cover framing, decorative motifs (e.g. navigational coordinates, botanical filigree, stamp insignias), image treatment tones, and caption voice.

#### C. Real Photo Color Analysis & Quantization (`photoColorAnalysis`)
- Downsamples canvas pixels to standard $100\times100$ matrix.
- Quantizes pixels across 5-bit RGB buckets ($32,768$ bins) and clusters dominant hues using 3D Euclidean distance thresholds ($\Delta E \ge 38$).
- Evaluates color temperature (`warm` vs `cool` vs `neutral`), saturation, and average luminance.
- Aggregates dominant colors across uploaded photos to harmonize album canvas, primary accent, and secondary accent tones.
- Caches palette results keyed by photo SHA-256 fingerprint.

#### D. WCAG 2.1 Contrast Assurance (`themeValidation`)
- Evaluates relative luminance $L = 0.2126 R + 0.7152 G + 0.0722 B$.
- Checks contrast ratios against WCAG 2.1 AA ($\ge 4.5:1$ for normal text, $\ge 3.0:1$ for secondary text).
- Automatically adjusts foreground text colors if initial contrast fails compliance.
- Validates physical page margins against book spine gutter safety standards.

#### E. Multimodal AI Integration Contract (`aiThemeService`)
- Defines `AiThemeServiceClient` and `MultimodalThemeRequest`/`MultimodalThemeResponse` interfaces.
- Implements `LocalDeterministicThemeAdapter` as the zero-dependency, local offline engine.
- Explicitly flags remote generative models as unconfigured (`isLocalFallback: true`, `aiContractStatus: 'local-deterministic-engine'`) to maintain architectural honesty.

---

### 5. Step 4 Editorial Collage & Album Layout Engine

#### A. 10 Core Layout Archetypes (`blueprints.ts`)
- **Full-Bleed Hero (`hero-full-bleed`)**: Edge-to-edge landscape vista ($100\% \times 100\%$) with overlay captioning.
- **Asymmetric Diptych (`asymmetric-diptych`)**: Dominant vertical portrait ($50\% \times 76\%$) paired with horizontal detail ($31\% \times 46\%$).
- **Panoramic Hero (`panoramic-hero`)**: Wide landscape hero ($88\% \times 64\%$) with generous top/bottom archival whitespace.
- **Feature and Details (`feature-plus-two`)**: Scene setter ($53\% \times 76\%$) flanked by two stacked square detail frames ($29\% \times 36\%$).
- **Horizon Triptych (`horizon-triptych`)**: Three rhythmic portrait frames ($27\% \times 48\%$) with horizontal cadence.
- **Contact Sheet (`contact-sheet`)**: Structured $3 \times 2$ archival gallery grid (6 slots) for street scenes and micro-memories.
- **Minimal Single Image (`minimal-single-image`)**: Solitary centered photograph ($64\% \times 68\%$) with $>30\%$ negative space.
- **Scrapbook Composition (`scrapbook-composition`)**: 3 layered frames with tactile rotations ($-2.5^\circ$, $+3.0^\circ$, $-1.0^\circ$) and drop shadows.
- **Photo Mosaic (`photo-mosaic`)**: 4-frame asymmetric modular puzzle balancing landscape, portrait, and square crops.
- **Chapter Milestone Divider (`chapter-divider`)**: Section milestone opener with destination headline, subtitle, narrative quote, and vignette frame.

#### B. Intelligent Photo Selection & Scoring (`photoSelector.ts`)
- Filters out soft-excluded photos while strictly respecting manual user inclusions (`userOverride: true`).
- Prunes duplicate cluster copies before slot assignment to prevent identical or near-duplicate shots from appearing across spreads.
- Calculates measurable hero suitability scores weighting resolution adequacy ($30\%$), Laplacian sharpness ($30\%$), exposure balance ($20\%$), and composition grade ($15\%$).
- Matches target slot aspect ratios (`portrait`, `landscape`, `square`, `panoramic`) against candidate photos.

#### C. Story Sequencing & Visual Rhythm (`sequencer.ts`)
- Paces album journey across opening spread, rhythmic middle body, and quiet closing coda.
- Enforces anti-repetition rules: prevents adjacent identical layouts and alternates between multi-photo and spacious spreads.
- Consumes Step 3 `DestinationTheme` preferences to prioritize category-aligned spreads (e.g. panoramic vistas for Alpine/Coastal, editorial diptychs for Parisian Romance).
- Generates honest captions from EXIF metadata (`sceneType`, `timeOfDay`, `dateTimeOriginal`), never inventing fictitious stories.

#### D. Interactive Spread Viewer (`EditorialSpreadViewer.tsx`)
- Renders two-page book spreads with real uploaded photos, theme canvas styling, and spine gutter line.
- Per-page layout selector allowing users to switch between all 10 layout blueprints on any individual page.
- Single-page regeneration (`regenerateSinglePageLayout`) without resetting or recomputing the rest of the album.
- Slot photo swapping and clearing without deleting original photographs from the library.
- Mini-spread thumbnail filmstrip with 1-click navigation.

---

### 6. 10-Step Implementation Roadmap

- **Step 1 (Completed):** Foundation, domain architecture, destinationThemeEngine, printExportEngine, landing page, project creation flow, and project repository shell.
- **Step 2 (Completed):** Real multi-file photo ingestion, IndexedDB media persistence, Web Crypto SHA-256 exact fingerprinting, 64-bit dHash perceptual clustering, Hamming distance classification, measurable print PPI and Laplacian sharpness grading, non-destructive curation with single-click restoration, and curated photo library workspace UI.
- **Step 3 (Completed):** Intelligent destination-aware design engine, geographic category inference, travel mood personalities, browser color quantization, photo palette aggregation, WCAG 2.1 contrast auto-correction, multimodal AI integration contract, and interactive theme explorer.
- **Step 4 (Completed):** Intelligent editorial collage and album layout engine, 10 core layout blueprints, hero scoring, deduplicated photo assignment, visual rhythm sequencer, single-page regeneration, slot photo assignment/removal, safe margins, and interactive spreads viewer.
- **Step 5 (Next):** Advanced narrative pacing, travel milestone chapters, and curatorial sequencing.
- **Step 6:** Interactive editorial album studio and folio drag-and-drop editor.
- **Step 7:** Cover monograph foil stamping and bespoke typography layout.
- **Step 8:** 300 DPI press-ready PDF export with bleed and crop marks.
- **Step 9:** Cross-device project sync and archive export/import.
- **Step 10:** Production hardening, end-to-end performance benchmarks, and deployment.

