# AURA — AI-assisted code review and career tools

## Quick review

[![CI](https://github.com/HARSHKDH/Code-Review-Platform---AURA/actions/workflows/ci.yml/badge.svg)](https://github.com/HARSHKDH/Code-Review-Platform---AURA/actions/workflows/ci.yml) · [Workflow results and preview artifacts](https://github.com/HARSHKDH/Code-Review-Platform---AURA/actions/workflows/ci.yml) · [Author portfolio](https://harshkdh.github.io/)

**Verification:** Frontend and backend builds, Prisma generation, and Chromium smoke tests for landing-page rendering, signup navigation and unauthenticated protected-route redirection. Full AI analysis requires configured services.

**Demo scope:** Frontend preview only; AI analysis and cloud storage require configured backend services. When a preview job succeeds, its screenshot is available under the workflow run’s Artifacts section.

### Application screenshot

![AURA landing page](docs/screenshots/aura.jpg)

Actual browser capture from [this CI run](https://github.com/HARSHKDH/Code-Review-Platform---AURA/actions/runs/52137339522). AI review, resume analysis and S3 uploads require configured backend services.

### Reproduce locally

Requirements: Node.js 22. Run from the repository root; see the detailed setup below for environment variables and backend configuration.

```bash
cd client
npm ci
npm run build
npm run dev
```


Aura is an full-stack artificial intelligence application engineered to accelerate software engineering careers. It is divided into two subsystems:
1. **Automated AI Code Review System:** Analyzes entire codebase repositories (via `.zip` uploads) to identify critical security vulnerabilities, performance bottlenecks, and code quality issues.
2. **AI Resume Builder & ATS Tracking System:** Allows users to upload unformatted resumes, intelligently extracts data using AI, populates an interactive editor, calculates Applicant Tracking System (ATS) scores, and provides a conversational AI career coach.

This document serves as a technical overview of the project. It explains every technology used, the specific properties that make them the right choice, the detailed communication pipelines between the frontend and backend, and the exact flow of data through the system from scratch.

---

## Architecture at a glance

```mermaid
flowchart LR
    A[React and TypeScript client] --> B[Express API]
    B --> C[(PostgreSQL via Prisma)]
    B --> D[Redis and Bull queue]
    D --> E[Code review worker]
    E --> F[Gemini API]
    E --> G[Object storage]
    E --> C
    B --> G
```

## Local development

Prerequisites: Node.js, npm, PostgreSQL, Redis for queued code review, and your own configured AI and storage credentials where required. The client uses a Vite proxy to the Express API on port 3000.

```bash
git clone https://github.com/HARSHKDH/Code-Review-Platform---AURA.git
cd Code-Review-Platform---AURA/server
npm install
npm run prisma:generate
# Configure the server environment and database before migrating.
npm run prisma:migrate
npm run dev
```

In a second terminal from the repository root:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. Check the API at http://localhost:3000/api/health. Review the server configuration and integrations for credentials; never commit secrets. For a frontend check, run `npm run lint` and `npm run build` in `client`. For a backend build, run `npm run build` in `server`.

**Scope:** AI findings and ATS scores are advisory, not guarantees of security or employment outcomes. The project handles potentially private code and resumes; use synthetic samples for demos and inspect data retention before real use.

---

## 🏗️ 1. Comprehensive Architecture & Technology Stack

The project adheres to a heavily decoupled **Client-Server Architecture**, augmented by a **Background Processing Layer** and **Cloud Object Storage**.

### A. The Frontend (Client Application)
The frontend is built as a Single Page Application (SPA) to ensure highly dynamic, uninterrupted user experiences.

1. **React 19 & TypeScript:** 
   - **Properties:** React 19 provides advanced concurrent rendering features, allowing the UI to remain responsive even during heavy re-renders (like updating the massive Live Preview resume document). TypeScript enforces strict structural typing, eliminating entire classes of runtime errors (e.g., trying to access `finding.sevrity` instead of `finding.severity`).
2. **Vite (Build Tool):**
   - **Properties:** Unlike Webpack, Vite uses native ES modules during development, resulting in near-instant Hot Module Replacement (HMR). For production, it relies on Rollup to create highly optimized, minified static bundles.
3. **Tailwind CSS v4 & Radix UI:**
   - **Properties:** Tailwind is a utility-first CSS framework that compiles down to only the exact classes used in the project, resulting in a microscopic CSS footprint. Radix UI provides the underlying JavaScript logic and ARIA accessibility attributes for complex interactive components (Modals, Selects, Dropdowns) without enforcing any visual styling, allowing us to build a completely bespoke aesthetic.
4. **Zustand (Global State Management):**
   - **Properties:** A minimalistic, un-opinionated state manager based on React hooks. We use it primarily for the `authStore` to maintain the user's logged-in status, JWT access token, and basic profile data across the entire application without prop-drilling.
5. **TanStack React Query (Server State Management):**
   - **Properties:** React Query is responsible for fetching, caching, synchronizing, and updating server data. If the user navigates away from the "Reviews" page and comes back, React Query knows whether to serve the cached data instantly or re-fetch it in the background based on stale-time configurations.

### B. The Backend (Server API)
The backend is a RESTful API responsible for routing, business logic, security, and orchestrating the AI and database layers.

1. **Node.js & Express.js:**
   - **Properties:** Node.js runs on the V8 JavaScript engine and utilizes an asynchronous, event-driven, non-blocking I/O model. Express is the middleware framework that intercepts incoming HTTP requests, passes them through security guards (rate limiters, JWT verifiers), and hands them to the controllers.
2. **PostgreSQL & Prisma ORM:**
   - **Properties:** PostgreSQL is a powerful, ACID-compliant relational database. We chose a relational model because the data is highly structured (e.g., a `User` has many `CodeReviews`, which have many `Findings`). Prisma acts as the Object-Relational Mapper (ORM). It generates a fully type-safe query client based on our `schema.prisma` file, preventing SQL injection natively and allowing us to write queries in TypeScript rather than raw SQL.
3. **AWS S3 (Simple Storage Service):**
   - **Properties:** S3 is a highly durable cloud object storage service. Storing massive `.zip` codebases or `.pdf` resumes directly on the Node.js server's hard drive would quickly consume all disk space and prevent horizontal scaling. Instead, Node streams files to S3 and only saves the S3 URL string in the PostgreSQL database.
4. **Redis & Bull (Background Task Queue):**
   - **Properties:** Redis is an in-memory data structure store. Bull is a Node library built on top of Redis to handle job queues. When a user uploads a 50MB codebase, analyzing it with AI takes 10-30 seconds. If Express waited for the AI to finish, the HTTP connection would time out. Instead, Express instantly puts a "Job" into the Redis Queue and tells the user "Processing". A completely separate background Worker constantly checks Redis, takes the job, executes the AI analysis, and saves the result to the DB asynchronously.

### C. The Artificial Intelligence Engine
1. **Google Generative AI (Gemini 1.5 Flash / Pro):**
   - **Properties:** Gemini 1.5 features a massive context window capable of ingesting hundreds of thousands of tokens simultaneously. This is the precise reason it was chosen for Code Reviews—it can look at 50 files of a codebase at exactly the same time to understand how a flaw in `auth.js` affects a route in `dashboard.js`. We use structured prompting (demanding strict JSON outputs) to ensure the AI's response can be parsed programmatically.

---

## 📡 2. Frontend-Backend Communication Details

The communication layer between the React client and the Express backend is highly orchestrated to ensure security, speed, and reliability.

### A. The REST API Protocol
All communication occurs over HTTP/1.1 (or HTTP/2 depending on the deployment server) using RESTful principles.
- The frontend uses **Axios**, an HTTP client that automatically transforms JSON payloads and handles error statuses.
- **CORS (Cross-Origin Resource Sharing):** Because the frontend runs on a different port/domain (e.g., `localhost:5173`) than the backend (`localhost:3000`), the backend Express server explicitly configures CORS headers to allow incoming requests, specifically allowing the `Authorization` header and credentials (cookies).

### B. The Authentication Pipeline (JWT Flow)
Aura uses a sophisticated, secure stateless authentication mechanism via JSON Web Tokens.
1. **Login:** User submits email/password. The backend hashes the password using `bcrypt` and compares it to the database.
2. **Token Generation:** The backend generates two things:
   - An **Access Token** (short lifespan, e.g., 15 minutes) sent back in the standard JSON response.
   - A **Refresh Token** (long lifespan, e.g., 7 days) sent as an `HttpOnly`, `Secure` cookie. It cannot be accessed by JavaScript, protecting it from Cross-Site Scripting (XSS) attacks.
3. **Axios Interceptors:** On the frontend, Axios is configured with an "Interceptor". Every time the frontend makes an API call (e.g., `api.get('/dashboard')`), the interceptor automatically attaches the Access Token as a Bearer header (`Authorization: Bearer <token>`).
4. **Silent Refresh:** If the Access Token expires, the backend responds with a `401 Unauthorized`. The Axios Interceptor catches this error automatically, hits a `/refresh` endpoint (which automatically sends the secure cookie), gets a brand new Access Token, and retries the original request seamlessly without the user ever noticing.

### C. Handling Complex Data (Multipart File Uploads)
Standard JSON requests cannot handle binary files like ZIPs or PDFs.
- When a user uploads a `.zip` file for code review, the frontend wraps it in a `FormData` object.
- Axios automatically sets the `Content-Type` header to `multipart/form-data; boundary=----WebKitFormBoundary...`.
- On the backend, standard Express cannot read this. We use **Multer**, a middleware designed explicitly for multipart parsing. Multer grabs the binary stream, puts it into a memory buffer (`req.file.buffer`), and passes it to the controller.

---

## ⚙️ 3. Full System Flow (Step-by-Step From Scratch)

Let's trace exactly what happens under the hood when a user interacts with the platform's core features.

### Flow 1: The Automated Code Review
1. **User Action:** The user clicks "Upload Project" on the dashboard and selects a `.zip` file.
2. **Client Dispatch:** The React frontend constructs a `FormData` object containing the ZIP and the user's custom instructions (e.g., "Focus on database queries"). The `reviewApi.submit` Axios method fires a POST request to `/api/review/submit`.
3. **Express Interception:** 
   - The `authenticate` middleware verifies the user's JWT.
   - The rate limiter ensures the user isn't spamming requests.
   - `multer` intercepts the stream and buffers the ZIP file.
4. **Controller Logic:** The `submitReview` controller triggers. It immediately streams the ZIP buffer to an AWS S3 bucket. Once uploaded, it creates a `CodeReview` record in PostgreSQL via Prisma with the status `QUEUED`.
5. **Job Enqueueing:** The controller calls `enqueueCodeReview()`, pushing the job ID and the S3 URL into the Redis Bull Queue. The controller returns a `201 Created` to the frontend.
6. **Worker Processing:** In the background, the Worker server notices a new job in Redis. It:
   - Downloads the ZIP from S3 or reads the buffer.
   - Uses the `unzipper` library to extract the files in memory.
   - Iterates through the files, skipping heavy binaries (like images) or `node_modules`.
   - Concatenates the directory structure and the text content of every relevant code file into a massive single string.
7. **AI Execution:** The Worker sends this massive string to the Gemini 1.5 API with strict system instructions: *"Act as a Senior Security Engineer. Analyze this codebase. Return ONLY a JSON object with 'findings'."*
8. **Data Persistence:** The AI returns the JSON. The Worker parses it and loops through the findings, creating a new `Finding` row in PostgreSQL for every vulnerability discovered, linking them to the parent `CodeReview`. The `CodeReview` status is updated to `COMPLETE`.
9. **Client UI Update:** The frontend, which has been utilizing React Query to poll the `/status` endpoint every few seconds, sees the status change to `COMPLETE`. It instantly triggers a re-fetch of the full review data, rendering the beautifully formatted, color-coded security dashboard.

### Flow 2: AI Resume Builder & ATS Tracking
1. **Document Ingestion:** The user drops their existing `.pdf` or `.docx` resume into the `TemplatePickerPage`.
2. **Text Extraction:** The backend receives the file via Multer. It uses `pdf-parse` (for PDFs) or `mammoth` (for Word docs) to strip out all styling and extract the raw, unformatted text string.
3. **AI Semantic Parsing:** This raw string is sent to Gemini with instructions to map the data into a strict schema (Personal Info, Experience, Education, Skills). Gemini intelligently determines that "SWE at Google 2021-2023" means Role: SWE, Company: Google, Start: 2021, End: 2023.
4. **Interactive Editor:** The parsed JSON is returned to the frontend and injected into the `ResumeEditorPage` React state. The dual-pane editor renders. As the user types in the left-side input fields, React state updates instantly, causing the right-side "Live Preview" (a scaled-down CSS representation of the resume) to re-render in real-time.
5. **ATS Scoring Module:** The user clicks the "ATS Score" tab. The frontend sends the entire current JSON state of the resume to the backend. The backend prompts Gemini to act as an Applicant Tracking System. Gemini evaluates keyword density, formatting structures, and bullet point impact, returning a calculated score (0-100) and an array of missing keywords.
6. **Conversational Career Coach:** The user opens the "AI Assistant" tab. They type: *"How do I make my Google experience sound better?"* The frontend sends this message, along with the *entire current resume JSON* and the previous chat history, to the backend. The Gemini AI reads the Google bullet points from the JSON context and replies with specific, contextualized rewrites.
7. **Final PDF Generation:** The user clicks "Export". The frontend sends the final JSON data to the backend. The backend fetches the raw HTML template string (stored in the database), finds the placeholder variables (like `{{name}}`), and injects the JSON data. Finally, it uses `html-pdf-node` (which spins up a headless Chromium browser instance in the background), renders the HTML, takes a pixel-perfect PDF snapshot, saves it to AWS S3, and hands the download URL back to the user.

---

## 🔐 Security & Optimization Protocols
- **Zod Data Validation:** Every incoming API request body is intercepted and validated against a strict Zod schema. If a user tries to send an array instead of a string, Zod throws a 400 error before the controller even executes, preventing server crashes.
- **Rate Limiting:** Express applies strict IP-based rate limiting using `express-rate-limit` backed by Redis, preventing malicious actors from spamming the expensive AI endpoints or performing brute-force login attacks.
- **Helmet Headers:** Express uses `helmet` to inject robust HTTP security headers, protecting the app from clickjacking and MIME-type sniffing.
- **Prisma SQL Injection Prevention:** By using Prisma ORM instead of raw parameterized SQL queries, parameterized ORM operations help reduce SQL injection risk; raw queries, validation, authorization, and configuration still require review.
