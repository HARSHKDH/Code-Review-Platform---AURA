import { GoogleGenerativeAI } from '@google/generative-ai';

const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const genAI = new GoogleGenerativeAI(GEMINI_KEY);

// Warn at startup if keys are missing or placeholder values
if (!GEMINI_KEY || GEMINI_KEY.startsWith('AIzaSy') === false) {
  console.warn('\x1b[33m⚠️  [AI] GEMINI_API_KEY appears to be missing or invalid. AI features will fail.\x1b[0m');
  console.warn('\x1b[33m   Get a free key at: https://aistudio.google.com/app/apikey\x1b[0m');
}


// Use Gemini 1.5 Flash — fast, free-tier friendly, very capable
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
const MODEL_PRO = 'gemini-2.5-pro';

// ─── Custom Template Analysis ────────────────────────────────────

export interface TemplateField {
  key: string;           // machine key, e.g. "candidate_name"
  label: string;         // human label, e.g. "Your Full Name"
  question: string;      // what AI will ask the user
  type: 'text' | 'textarea' | 'date' | 'list'; // input hint
  placeholder: string;   // placeholder for the field
  required: boolean;
}

export interface CustomTemplateAnalysis {
  fields: TemplateField[];
  templateTitle: string;
  description: string;
}

export async function analyzeCustomTemplate(htmlContent: string): Promise<CustomTemplateAnalysis> {
  const model = genAI.getGenerativeModel({ model: MODEL });

  const prompt = `You are an expert document analyst. I will give you an HTML resume template.
Your job is to:
1. Find ALL placeholders that need to be filled in (anything in {{double braces}}, [BRACKETS], __UNDERSCORES__, or any clearly blank/placeholder area)
2. Generate smart, conversational questions for each field
3. Categorize each field with its type

Return ONLY valid JSON. No explanation, no markdown, no backticks.

Rules:
- key: a unique snake_case machine key (e.g. "full_name", "job_title", "company_1_name")
- label: short human-friendly label
- question: a natural conversational question (e.g. "What is your full name?")
- type: "text" for short answers, "textarea" for paragraphs, "date" for dates, "list" for comma-separated items
- placeholder: example placeholder text
- required: true for essential fields like name/email, false for optional ones

Return this exact structure:
{
  "templateTitle": "Name of this template type",
  "description": "Brief description of what kind of resume this template creates",
  "fields": [
    {
      "key": "full_name",
      "label": "Full Name",
      "question": "What is your full name?",
      "type": "text",
      "placeholder": "e.g. John Smith",
      "required": true
    }
  ]
}

HTML Template:
${htmlContent.substring(0, 8000)}`; // cap to avoid token limit

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned) as CustomTemplateAnalysis;
}

export async function fillCustomTemplate(
  htmlTemplate: string,
  fields: TemplateField[],
  answers: Record<string, string>
): Promise<string> {
  const model = genAI.getGenerativeModel({ model: MODEL });

  const fieldMap = fields.map(f => `${f.key}: "${answers[f.key] || ''}"`).join('\n');

  const prompt = `You are a document filling assistant. Fill in the HTML template with the provided values.

Rules:
- Replace every placeholder ({{key}}, [KEY], __key__, or similar) with the corresponding value
- If a value is empty for an optional field, replace with a tasteful placeholder or leave blank
- Keep ALL HTML structure, CSS styles, and formatting exactly as-is
- Return ONLY the complete filled HTML document, nothing else

Field values to insert:
${fieldMap}

HTML Template to fill:
${htmlTemplate}`;

  const result = await model.generateContent(prompt);
  return result.response.text()
    .replace(/^```html\n?/i, '')
    .replace(/^```\n?/, '')
    .replace(/```\n?$/, '')
    .trim();
}

export async function customTemplateChatMessage(
  userMessage: string,
  fields: TemplateField[],
  answers: Record<string, string>,
  history: Array<{ role: 'user' | 'model'; text: string }>
): Promise<{ reply: string; updatedAnswers: Record<string, string>; nextField: TemplateField | null; isComplete: boolean }> {
  const model = genAI.getGenerativeModel({ model: MODEL });

  const filledFields = Object.keys(answers).filter(k => answers[k]?.trim());
  const pendingFields = fields.filter(f => !answers[f.key]?.trim());
  const nextField = pendingFields[0] || null;
  const isComplete = pendingFields.length === 0;

  const historyText = history.slice(-6).map(m => `${m.role === 'user' ? 'User' : 'AI'}: ${m.text}`).join('\n');

  const prompt = `You are a friendly resume assistant helping a user fill in their custom resume template.

Template fields needed:
${fields.map(f => `- ${f.key} (${f.label}) [${f.required ? 'required' : 'optional'}]: ${f.question}`).join('\n')}

Already collected answers:
${filledFields.length > 0 ? filledFields.map(k => `- ${k}: "${answers[k]}"`).join('\n') : 'None yet'}

Still needed:
${pendingFields.length > 0 ? pendingFields.map(f => `- ${f.key} (${f.label})`).join('\n') : 'All fields collected!'}

Recent conversation:
${historyText || 'This is the start of the conversation.'}

User's latest message: "${userMessage}"

Your task:
1. Extract any answer the user just provided from their message and map it to the correct field key
2. Thank them briefly for the info
3. Ask the next pending question naturally, or say all done if complete
4. Keep replies SHORT and friendly (1-3 sentences max)

Return ONLY valid JSON:
{
  "reply": "Got it! Now, what is your email address?",
  "extractedAnswers": { "field_key": "extracted value from user message" },
  "isComplete": false
}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  const parsed = JSON.parse(text) as { reply: string; extractedAnswers: Record<string, string>; isComplete: boolean };

  const updatedAnswers = { ...answers, ...parsed.extractedAnswers };
  const stillPending = fields.filter(f => !updatedAnswers[f.key]?.trim());

  return {
    reply: parsed.reply,
    updatedAnswers,
    nextField: stillPending[0] || null,
    isComplete: parsed.isComplete || stillPending.length === 0,
  };
}



// ─── Resume Analysis ─────────────────────────────────────────────

export interface ResumeAnalysisResult {
  detectedFields: string[];
  data: Record<string, unknown>;
}

export async function analyzeResume(resumeText: string): Promise<ResumeAnalysisResult> {
  const model = genAI.getGenerativeModel({ model: MODEL });

  const prompt = `You are a resume parser. I will give you the raw text extracted from a person's resume.

Your job is to:
1. Detect which sections/fields are present in this resume
2. Extract the data for each detected field

IMPORTANT RULES:
- Only include fields that actually exist in the resume. Do not add fields that are not present.
- If a section has no content, do not include it.
- Return ONLY valid JSON. No explanation, no markdown, no backticks.

The possible fields you may detect are:
- personalInfo: { name, email, phone, location, website, linkedin, github, summary }
- experience: Array of { company, role, startDate, endDate, isCurrent, location, bullets[] }
- education: Array of { institution, degree, field, startDate, endDate, gpa }
- skills: Array of { category, items[] } (e.g. { category: "Languages", items: ["Python", "JavaScript"] })
- projects: Array of { name, description, techStack[], link, bullets[] }
- certifications: Array of { name, issuer, date, credentialId, credentialUrl }
- languages: Array of { language, proficiency }
- volunteering: Array of { organization, role, duration, description }
- awards: Array of { title, issuer, date, description }
- publications: Array of { title, publisher, date, url }

Return this exact JSON structure (only include keys for detected fields):

{
  "detectedFields": ["personalInfo", "experience", "education", "skills"],
  "data": {
    "personalInfo": { "name": "...", "email": "...", ... },
    "experience": [...],
    ...
  }
}

Resume text:
${resumeText}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();

  // Strip any accidental markdown fences
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned) as ResumeAnalysisResult;
}

// ─── ATS Score ───────────────────────────────────────────────────

export interface ATSScoreResult {
  overallScore: number;
  breakdown: {
    contactInfo: number;
    summary: number;
    workExperience: number;
    education: number;
    skills: number;
    formatting: number;
    keywords: number;
  };
  suggestions: string[];
  strengths: string[];
  missingKeywords: string[];
  passRate: 'High' | 'Medium' | 'Low';
}

export async function scoreATS(resumeData: Record<string, unknown>): Promise<ATSScoreResult> {
  const model = genAI.getGenerativeModel({ model: MODEL });

  const prompt = `You are an ATS (Applicant Tracking System) expert. Analyze this resume data and provide a comprehensive ATS compatibility score.

Resume Data (JSON):
${JSON.stringify(resumeData, null, 2)}

Score the resume on these criteria (0-100 each):
1. contactInfo: Does it have name, email, phone, location, LinkedIn? (20 points)
2. summary: Is there a professional summary with keywords? (15 points)
3. workExperience: Are bullet points action-oriented with quantifiable results? (25 points)
4. education: Is education clearly listed with degrees and dates? (10 points)
5. skills: Are there relevant technical/soft skills listed? (15 points)
6. formatting: Is the structure clean and ATS-parseable? (5 points)
7. keywords: Does it contain industry-standard keywords? (10 points)

Return ONLY valid JSON, no markdown, no explanation:
{
  "overallScore": 78,
  "breakdown": {
    "contactInfo": 18,
    "summary": 12,
    "workExperience": 20,
    "education": 8,
    "skills": 12,
    "formatting": 4,
    "keywords": 4
  },
  "suggestions": ["Add quantifiable achievements to work bullets", "Include more industry keywords"],
  "strengths": ["Strong contact information", "Clear education section"],
  "missingKeywords": ["agile", "cross-functional", "stakeholder"],
  "passRate": "Medium"
}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned) as ATSScoreResult;
}

// ─── Resume Chatbot ────────────────────────────────────────────────

export async function chatWithResume(
  message: string,
  resumeData: Record<string, unknown>,
  conversationHistory: Array<{ role: 'user' | 'model'; text: string }>
): Promise<string> {
  const model = genAI.getGenerativeModel({ model: MODEL });

  const historyText = conversationHistory
    .map(m => `${m.role === 'user' ? 'User' : 'AI'}: ${m.text}`)
    .join('\n');

  const prompt = `You are a professional career coach and resume expert. You have access to the user's resume data and can answer questions about it, provide improvement tips, help with phrasing, suggest keywords, and give career advice.

User's Resume Data:
${JSON.stringify(resumeData, null, 2)}

Conversation History:
${historyText || 'No previous messages.'}

User's latest message: ${message}

Respond helpfully and concisely. If they ask about their resume, reference specific details from it. Provide actionable advice. Use markdown formatting when helpful (bullet points, bold text). Keep responses under 300 words unless a detailed explanation is needed.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

// ─── Code Review ─────────────────────────────────────────────────

export interface CodeReviewFinding {
  severity: 'CRITICAL' | 'WARNING' | 'SUGGESTION';
  category: 'Security' | 'Code Quality' | 'Performance' | 'Best Practices';
  title: string;
  description: string;
  filePath: string | null;
  lineNumber: number | null;
  suggestion: string;
}

export interface CodeReviewResult {
  findings: CodeReviewFinding[];
  summary: string;
}

export async function reviewCode(
  fileTree: string,
  fileContents: string,
  userNotes: string,
  focusAreas: string[]
): Promise<CodeReviewResult> {
  const model = genAI.getGenerativeModel({ model: MODEL });

  const prompt = `You are an expert senior software engineer conducting a thorough code review.
Analyze the provided codebase and identify issues across these categories:
- Security: SQL injection, XSS, CSRF, hardcoded secrets, insecure dependencies, authentication flaws, path traversal, command injection, CORS misconfigurations
- Code Quality: code duplication, overly complex functions, missing error handling, poor naming, God objects, dead code
- Performance: N+1 queries, missing indexes (if SQL visible), unnecessary re-renders (React), unoptimized loops, memory leaks
- Best Practices: missing input validation, no rate limiting, no logging, poor separation of concerns, missing documentation on public APIs

Return ONLY a JSON object. No explanation, no markdown, no backticks. This exact structure:

{
  "findings": [
    {
      "severity": "CRITICAL" | "WARNING" | "SUGGESTION",
      "category": "Security" | "Code Quality" | "Performance" | "Best Practices",
      "title": "Short title under 60 chars",
      "description": "Clear explanation of what the problem is and why it is dangerous or bad",
      "filePath": "relative/path/to/file.js or null",
      "lineNumber": 42 or null,
      "suggestion": "Specific actionable fix — include a short corrected code snippet if helpful"
    }
  ],
  "summary": "2-3 sentence overall assessment of the codebase quality and main concerns"
}

Rules:
- CRITICAL: issues that can directly cause data breach, unauthorized access, or data loss
- WARNING: issues that reduce reliability, maintainability, or have moderate security risk
- SUGGESTION: style issues, minor improvements, good-to-have changes
- Maximum 25 findings total. Prioritize the most important ones.
- Be specific: name the file and line number whenever you can identify it
- Do not invent issues. Only report what you actually see in the code.

File tree:
${fileTree}

File contents:
${fileContents}

User's notes about the project: ${userNotes || 'None provided'}
Focus areas requested: ${focusAreas.length > 0 ? focusAreas.join(', ') : 'All areas'}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned) as CodeReviewResult;
}
