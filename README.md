# Atelier Voyage — Intelligent Travel Album Designer
> Transform raw travel memories into curated, museum-grade editorial photo books and monographs.

Atelier Voyage is an intelligent travel monograph creation studio designed with the restraint and sophistication of an editorial art director. It automatically groups burst duplicates, evaluates photographic print quality, synthesizes destination-aware themes, lays out narrative multi-page albums, empowers fine-grained interactive studio editing with AI design assistance, generates print-ready ISO prepress PDFs with bleed and crop marks, and provides portable, secure `.atelier` backup and sharing.

---

## 🏛️ Quick Start & Local Development

Atelier Voyage runs locally with Next.js 16 (Turbopack) and Node.js.

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure Gemini API credentials for live AI Art Direction
cp .env.example .env.local
# Edit .env.local and enter your GEMINI_API_KEY if desired.
# Note: The application operates with 100% full fidelity in offline fallback mode
# using deterministic local algorithms if no API key is provided.

# 3. Start local development server
npm run dev

# 4. Run automated test suite (104 tests across 17 test suites)
npm test

# 5. Run TypeScript type check
npx tsc --noEmit

# 6. Run ESLint code quality check
npm run lint

# 7. Build optimized production bundle
npm run build
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🎯 Implemented Features (Steps 1–10)

### Step 1: Foundation & Editorial Design System
- Architectural design system inspired by archival monograph aesthetics: linen canvas, warm neutrals, restrained editorial serif typography (`Playfair Display`, `Inter`).
- WCAG AA compliant contrast ratios with automated tone corrections.
- Zero external CSS dependencies (TailwindCSS v4 utility architecture).

### Step 2: Photo Ingestion & Duplicate Intelligence
- **Multi-File Processing:** Drag-and-drop batch ingestion with concurrency pools and progress cancellation.
- **Dual-Engine Deduplication:**
  - Cryptographic SHA-256 exact matching for bit-identical files.
  - 64-bit perceptual difference hashing (`dHash`) with Hamming distance categorization (exact, likely duplicate, similar scene, unique).
- **Quality Assessment:** Laplacian edge variance for sharpness, histogram clipping analysis, and effective print PPI calculation.
- **High-Capacity Media Storage:** IndexedDB (`atelier_voyage_media_v1`) stores full-resolution photo blobs and thumbnail caches locally.

### Step 3: Destination-Aware AI Design Engine
- Regional visual identity synthesis based on travel destination (Amalfi Coast, Kyoto, Paris, Swiss Alps, Safari, etc.).
- Dominant color extraction from photographs influencing canvas undertones, border accents, and foil colors.
- Deterministic, accessible color palette generation.

### Step 4: Intelligent Editorial Collage & Layout Engine
- 10 distinct editorial layout archetypes: `hero-full-bleed`, `asymmetric-diptych`, `panoramic-hero`, `feature-plus-two`, `horizon-triptych`, `contact-sheet`, `minimal-single-image`, `scrapbook-composition`, `photo-mosaic`, `chapter-divider`.
- Chronological and editorial rhythm sequencing modes.
- Physical page dimension constraints and margin calculations.

### Step 5: Photo Understanding & Curation Engine
- EXIF metadata extraction for camera parameters, timestamps, and orientation.
- Subject classification and hero shot candidate scoring.
- User caption preservation: custom notes and captions survive regeneration intact.

### Step 6: Interactive Editorial Studio
- Direct manipulation canvas for dragging, resizing, and cropping photo frames.
- In-frame zoom (1.0x to 3.0x), focal point positioning, and rotation.
- Contextual properties inspector panel and bottom page filmstrip ribbon.
- 50-step deep undo/redo history machine (`Ctrl+Z`, `Ctrl+Y`).
- Safe regeneration: preserves user-customized pages while refreshing unedited spreads.

### Step 7: AI Design Intelligence
- Multi-tier AI Art Director architecture:
  - **Server-Side Live Multimodal AI:** Google Gemini 2.0 Flash integration via Next.js route handlers (`/api/ai/design-assistant`, `/api/ai/art-director`).
  - **Local Deterministic Fallback:** Built-in linguistic intent parser and editorial art director working 100% offline.
- Secure, allowlisted proposal validation: AI cannot invent photos, delete library assets, or corrupt saved state.

### Step 8: Print-Ready PDF Export Engine
- High-fidelity PDF generation using pure JavaScript `pdf-lib` (runs in browser and server without native C++ canvas dependencies).
- Physical prepress geometry: MediaBox, BleedBox, TrimBox, 3.175mm (0.125") bleed extension, safe margins, and 4-corner vector crop marks.
- Support for common photobook formats: 8"×8" Square, 10"×10" Grand Exhibition, 8.5"×11" Editorial Portrait, 11"×8.5" Panoramic, A4 Portrait, and A4 Landscape.
- Preflight inspection: true effective PPI auditing per slot, warning for images below 300/170 PPI, and safe margin breach detection.
- Vector typography rendering with Unicode normalization, line wrapping, and editorial page folios.

### Step 9: Project Portability, Backup & Sharing
- **Portable `.atelier` Archives:** Complete, documented JSON package containing manifest, project metadata, editorial spreads, and Base64-encoded original photo blobs.
- **Atomic Import & Validation:** Schema version verification (`1.0.0`), XSS/HTML sanitization, duplicate ID collision detection, and "Restore as New Project" default.
- **Client-Side Sharing:** Web Share API integration with clipboard copy fallback and editorial summary text generation.
- **100% Private Local Architecture:** Zero cloud dependencies or mandatory accounts; photographs stay on the user's device.
- **Project Management:** Search by title/destination, sorting by recently edited/created, inline rename, duplicate copy, and deletion.

### Step 10: Final Quality Assurance & Release Readiness
- Complete automated test suite: 104 passing tests across 17 test suites (`npm test`).
- TypeScript strict type checking passes with zero errors (`npx tsc --noEmit`).
- ESLint code quality check passes with zero errors and zero warnings (`npm run lint`).
- Next.js Turbopack production build compiles with exit code 0 (`npm run build`).

---

## 🔒 Security & Privacy Commitments

1. **Private by Default:** All uploaded photographs, fingerprints, and album layouts remain strictly within local browser storage (`IndexedDB` and `localStorage`).
2. **Server-Side API Isolation:** External AI credentials (`GEMINI_API_KEY`) reside exclusively in server-side environment variables and are never sent to client bundles or logged.
3. **Secret Stripping on Export:** Exported `.atelier` backups and PDF documents are audited to strip any API keys, tokens, or machine filesystem paths.
4. **Input Sanitization:** Imported archives are parsed defensively and sanitized against HTML/script injection before mounting.

---

## 🚀 Deployment Instructions

### Environment Variables
| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Optional | Google Gemini API key for live multimodal analysis. If omitted, local deterministic Art Director fallback operates seamlessly. |

### Vercel / Cloudflare / Node Hosting
1. Set the build command to `npm run build`.
2. Set the output directory to `.next`.
3. Configure `GEMINI_API_KEY` in your hosting provider's secret dashboard.
4. Deploy using standard Next.js deployment adapters.
