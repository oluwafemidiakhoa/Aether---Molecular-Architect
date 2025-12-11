
# AETHER | Molecular Architect
### The Universal Biological Intelligence Interface

**Aether** is a next-generation scientific workbench that unifies protein design, genomic analysis, and molecular dynamics into a single, sentient interface powered by **Google Gemini 3 Pro**.

![License](https://img.shields.io/badge/License-MIT-blue.svg)
![Status](https://img.shields.io/badge/Status-Experimental-orange.svg)
![Powered By](https://img.shields.io/badge/AI-Gemini_3_Pro-4285F4.svg)

## 🧬 System Architecture

Aether operates as a React SPA with a "thin client, fat model" architecture. It leverages the Gemini API not just for text, but as a reasoning kernel that drives simulation logic, data structuring, and visualization parameters.

### Modules

1.  **Mission Control (Dashboard)**
    *   **Architecture**: Multimodal Vision Pipeline.
    *   **Function**: Ingests raw scientific data (images, PDFs via text extraction, lab notes). Gemini 3 Pro (Vision) extracts structured JSON entities (residues, domains, equations) which are then dispatched to specialized modules.
    *   **Search**: Grounded scientific query engine connected to PDB/UniProt via Gemini Search Tools.

2.  **Engineering Core (AlphaFold Interface)**
    *   **De Novo Design**: Uses LLM reasoning to "hallucinate" new protein structures based on functional text prompts (e.g., "Design a plastic-degrading enzyme").
    *   **Logic**: Simulated inference engine. It uses Gemini to predict pLDDT scores and PAE matrices based on sequence homology reasoning, then visualizes the result.

3.  **Genomics (AlphaGenome)**
    *   **Variant Analysis**: Integration with AlphaMissense concepts.
    *   **Visualization**: Maps genomic loci directly to 3D structures (PDBs) to visualize the spatial impact of missense mutations.

4.  **Molecular Dynamics (Dynamics)**
    *   **Physics Engine**: Aether simulates MD trajectories by calculating thermodynamic decay towards equilibrium states.
    *   **Visual Feedback**: The NGL viewer is coupled to the simulation state, modifying the atom vibration and spin rate to visually represent thermal energy ($k_B T$).

5.  **Structural Analytics**
    *   **Deep Profiling**: Implements Chou-Fasman algorithms alongside LLM reasoning to predict secondary structure propensity and subcellular localization.
    *   **Interactive Matrix**: A custom Canvas-based visualization of the Predicted Aligned Error (PAE) matrix.

6.  **Sentient Voice Interface (Live API)**
    *   **Protocol**: WebSockets (WSS).
    *   **Model**: `gemini-2.5-flash-native-audio-preview`.
    *   **Capabilities**: Full duplex voice interaction. The agent uses `function_calling` to navigate the React Router state (`navigate_to_module`) and trigger complex async workflows (`run_simulation`).

---

## 📂 Repository Structure

```
src/
├── index.html                   # Entry point
├── index.tsx                    # React Root
├── App.tsx                      # Main Application Router & Layout
├── types.ts                     # TypeScript Interfaces
├── services/
│   └── gemini.ts                # Gemini API Client (Reasoning/Vision/Search)
├── hooks/
│   ├── useLiveAgent.ts          # WebSocket Hook for Gemini Live API
│   └── useLogStream.ts          # Simulation log generation hook
├── components/
│   ├── ProteinViewer.tsx        # NGL.js 3D Molecular Viewer
│   ├── SystemGuide.tsx          # Interactive Manual & Architecture Docs
│   ├── VoiceOrb.tsx             # Live API Visual Indicator
│   └── Shared.tsx               # Reusable UI Components
└── views/
    ├── DashboardView.tsx        # Hero, Multimodal Vision, Generative Studio
    ├── AlphaFoldView.tsx        # Engineering Core (Protein/DNA/RNA/Ligand)
    ├── GenomicsView.tsx         # Genomic Variant Analysis
    ├── SimulationView.tsx       # Molecular Dynamics Simulation
    └── AnalyticsView.tsx        # Structural Profiling & Charts
```

---

## 🛠️ Technology Stack

*   **Frontend**: React 19, TypeScript, Tailwind CSS (Custom "Science" Theme).
*   **3D Rendering**: NGL.js (WebGL) with custom cinematic lighting configuration (Perspective Camera, Linear Fog, Ambient Occlusion emulation).
*   **AI Core**: `@google/genai` SDK.
    *   **Reasoning**: `gemini-3-pro-preview` (High budget thinking).
    *   **Live Interaction**: `gemini-2.5-flash-native-audio-preview`.
    *   **Imaging**: `gemini-3-pro-image-preview` (1K/2K generation).
    *   **Fast Data**: `gemini-2.5-flash`.

---

## 🚀 Installation & Setup

1.  **Environment Variables**:
    Ensure your environment provides a valid `API_KEY` with access to the Google Gemini API (Paid tier recommended for Vision/Live features).

2.  **Install Dependencies**:
    ```bash
    npm install
    ```

3.  **Run Application**:
    ```bash
    npm start
    ```

---

## 🔧 Advanced Troubleshooting

### 1. "Internal Error Occurred" (Live API Disconnect)
**Symptom**: The Voice Orb spins indefinitely or disconnects immediately.
**Technical Cause**: WebSocket session orphaning. If the React component unmounts but the WebSocket `close()` handshake isn't completed, the server may keep the session alive, rejecting new connections.
**Resolution**: 
*   Hard Refresh (`Ctrl+Shift+R`) to force-close all browser socket threads.
*   Ensure you interact with the DOM (click anywhere) before activating the mic, as browsers block `AudioContext.resume()` until user gesture.

### 2. "WebGL Context Lost" / Black Viewer
**Symptom**: The 3D protein viewer is black or displays a sad face.
**Technical Cause**: GPU memory exhaustion. NGL.js `Stage` objects are heavy. If React re-renders the component too often without calling `stage.dispose()`, VRAM leaks occur.
**Resolution**:
*   The `ProteinViewer.tsx` implements a `ResizeObserver` to handle layout shifts. Try resizing the window to trigger a re-draw.
*   Close other tabs using WebGL (Maps, Figma, other 3D apps).

### 3. API Quota / Rate Limiting (429)
**Symptom**: Analysis returns "Network error" or fails silently.
**Technical Cause**: `gemini-3-pro` has strict RPM (Requests Per Minute) limits.
**Resolution**:
*   The app does *not* currently implement a request queue. You must manually pace your requests (wait 60s between heavy image analysis tasks).

### 4. Audio Input/Output Issues
**Symptom**: "Failed to access microphone".
**Technical Cause**: Browser security policy or HTTPS requirement.
**Resolution**:
*   Apps using `navigator.mediaDevices` **must** be served over HTTPS or `localhost`.
*   Check that your OS System Settings allow the browser to access the microphone.

### 5. Interaction Highlights Not Appearing
**Symptom**: Toggling "Interactions" zooms but shows nothing.
**Technical Cause**: NGL selection logic filters for `(not ligand and not water) and within 4.0 of ligand`. If the PDB file has no `HETATM` records (ligands), the selection is empty.
**Resolution**:
*   Load a complex like `1CAO` or `4HHB` (Hemoglobin). Simple proteins like `1CRN` often lack ligands.

---

## 🔬 Scientific Disclaimers

*   **Simulation vs. Reality**: The "AlphaFold" and "MD" modules in this app are **interfaces** powered by LLM reasoning. While highly plausible, the data is generated by AI (Gemini 3 Pro) and should be treated as hypothetical structural predictions rather than calculated physics.
*   **PDB Loading**: The app fetches live data from RCSB PDB. If RCSB is down, fallback visualization (Crambin - 1CRN) is used.
