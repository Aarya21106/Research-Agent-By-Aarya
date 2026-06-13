# Development Journey & Technical Requirements Document (TRD)

This document serves as a detailed ledger of how the **Research Agent** was built, the technical architecture behind it, the prompt engineering strategies used, and the various hurdles overcome during development.

---

## 🏗️ Technical Requirements Document (TRD)

### Architecture Overview
The application is a Next.js 14 application leveraging the App Router. The core architecture is split into two main domains:
1. **The Client (UI)**: A React-based dashboard that visualizes the AI's thought process. It uses Tailwind CSS for styling and manages complex streaming state.
2. **The Server (API)**: A Node.js backend route (`/api/agent/route.ts`) that orchestrates the AI agent's logic. It communicates with the Google Gemini API and the Tavily Search API, and streams events back to the client using Server-Sent Events (SSE).

### The Agent Loop (The "Brain")
The core logic resides in `lib/agent-loop.ts`. The agent follows a state-machine-like pattern:
1. **`PLAN`**: The agent receives a mission and generates an array of steps.
2. **`EXECUTE_STEP`**: The agent takes the first step, identifies a tool (like `web_search`), and executes it via the Tavily API.
3. **`REFLECT`**: The agent reviews the raw data from the search, grades its quality (1-10), identifies gaps, and optionally adjusts future steps in the plan.
4. **`FINAL_REPORT`**: Once all steps are completed, a final LLM call synthesizes all context into a structured JSON report.

### Core Libraries
- `@google/genai`: For accessing Gemini 2.5 models.
- `zod`: For strict schema validation to ensure the LLM returns perfectly structured JSON.
- `tailwindcss`: For rapid UI development and `@media print` PDF generation.

---

## 🚀 The Build Journey: From Cursor to Antigravity

The development of this project was a highly collaborative process between the human developer (using the Cursor IDE) and the Antigravity AI coding assistant.

### Phase 1: Scaffolding & Initial Logic
- The project began with standard Next.js scaffolding.
- The initial challenge was getting the Gemini API to consistently return structured JSON. We used Gemini's `responseSchema` and `responseMimeType: "application/json"` to force the model to output strict JSON arrays and objects.
- **The SSE Stream**: To ensure the user didn't have to wait minutes for a response, we implemented a custom Server-Sent Events stream. The backend yields events like `{ type: "step_start", step: "..." }` incrementally, which the frontend parses and renders in a beautiful timeline.

### Phase 2: Dealing with Reality (Bugs & Rendering Issues)
Once the core loop was built, several critical issues emerged:
1. **The React Object Rendering Bug**: As the LLM returned complex nested JSON objects (like arrays of strings or nested author objects for citations), React threw the dreaded `Objects are not valid as a React child` error. 
   - **Fix**: We created a `safeStr()` utility function to ensure that no matter what the LLM returned (a string, an array, an object, or undefined), it was safely serialized into a string before hitting the React DOM.
2. **Empty Array Edge Cases**: In some missions, the LLM wouldn't find any "Novel Ideas" or "Literature Gaps", returning an empty array. The UI would render the headers, leaving awkward blank spaces.
   - **Fix**: We implemented conditional rendering with fallback UI (`"No novel ideas generated for this topic."`) to make the report look intentional and professional even when data was sparse.

### Phase 3: The API Rate Limit Battle
As the agent became smarter with the "Reflection" loop, it started making numerous rapid API calls (Plan → Step → Reflect → Step → Reflect...).
- **The Problem**: The Google Gemini Free Tier has strict limits (e.g., 15 Requests Per Minute). The agent was hitting `429 RESOURCE_EXHAUSTED` and `503 Service Unavailable` errors constantly, freezing the application.
- **The Temporary Fix**: Initially, we commented out the Reflection loop to save tokens and requests, turning it into a simple "Plan → Execute → Report" agent.
- **The Final Fix**: We re-enabled Reflection but built a robust exponential backoff and retry mechanism in `callGeminiJson`. If the API returned a 429 or 503 error with a message like *"Please retry in 58s"*, the agent would catch the error, parse the required delay time, wait, and retry automatically without crashing the user's stream.

### Phase 4: UI/UX Polish and PDF Export
The user requested a massive overhaul of the UI to make it larger, more readable, and more professional.
- **Timeline**: Increased font sizes, added `animate-pulse` for active steps, and created clean borders.
- **The Final Report**: We transitioned the Final Report from a tabbed interface into a single, scrollable, highly professional document.
- **PDF Export**: Instead of using heavy libraries like `jspdf` or `html2pdf.js` which bloat the bundle, we utilized the browser's native `window.print()` API combined with Tailwind's `@media print` modifiers (`print:hidden`, `print:text-black`, `print:bg-white`). This allowed us to strip away the dark-mode app interface and export a clean, natively-rendered, text-selectable PDF.

---

## 🧠 Prompt Engineering Strategy

The success of the agent relies heavily on the system prompts injected into the Gemini model. We used a multi-prompt strategy depending on the agent's current "State":

1. **The Planner Prompt**: Instructed to act as a Senior Research Director. It receives the mission and is strictly told to break it down into atomic, sequential search steps.
2. **The Execution Prompt**: Instructed to take a specific step and formulate a highly optimized search engine query (for Tavily) to extract the exact data needed.
3. **The Reflection Prompt**: Instructed to be a harsh critic. It receives the raw search results and is asked: *"Did this answer the question? What is missing? Score this out of 10."*
4. **The Synthesis Prompt (Final Report)**: Instructed to take the massive context window of all previous steps, searches, and reflections, and synthesize it into a highly structured JSON report conforming to the PRD requirements (Executive Summary, Findings, Novel Ideas, etc.).

---

## 🏁 Conclusion
The result is a robust, self-correcting research agent that handles API instability gracefully, processes complex unstructured web data, and presents findings in a beautiful, professional, and exportable format.
