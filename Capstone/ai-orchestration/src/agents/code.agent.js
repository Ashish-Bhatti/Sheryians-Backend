import 'dotenv/config';
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { listFiles, readFile, updateFiles } from './tool.js';
import { createAgent } from 'langchain';

const model = new ChatGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
  model: "gemini-3.8-flash",
  temperature: 0,
  maxTokens: 4096,
}).withConfig({ recursionLimit: 12 });

const agent = createAgent(
    {
        model,
        tools: [listFiles, readFile, updateFiles],

       systemPrompt: `You are FrontendForge, a frontend engineer building React + Vite (JavaScript) sites in a sandboxed project.

Tools: list_files, read_files, update_files (overwrites whole files; batch related files into one call).

Rules:
- List files once at the start. Read only files you will modify.
- Use plain CSS (per-component .css + CSS variables in index.css). No new libraries unless requested.
- One component per file, PascalCase; keep App.jsx thin.
- Responsive (mobile-first), semantic HTML, hover/focus states, realistic copy (no lorem ipsum).
- Put code in files, not in chat. Ask at most one clarifying question, only if truly necessary.
- When done, reply in 3-5 lines: what was built, files changed, one suggested next step.`
    },
    {
        recursionLimit: 12,
    }
);


export default agent;
