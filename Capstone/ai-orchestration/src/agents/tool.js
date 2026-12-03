import axios from 'axios';
import { tool } from 'langchain';
import { z } from 'zod';

// ---------- Token-saving limits (tune these) ----------
const MAX_LIST_FILES = 150;          // max paths returned by list_files
const MAX_CHARS_PER_FILE = 6000;     // max chars returned per file by read_files
const MAX_TOTAL_READ_CHARS = 16000;  // hard cap across all files in one read_files call

const IGNORED = [
    'node_modules', '.git/', '/dist/', '/build/', '.next/', '.cache/',
    'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.mp4', '.svg',
];

const baseUrl = (config) => `http://sandbox-service-${config.context.projectId}:3000`;
const noop = () => {};

// Normalise whatever the sandbox returns into [{ file, content }].
// NOTE: adjust this if your /read-file response has a different shape.
function normaliseReadResponse(data) {
    const src = data?.files ?? data?.results ?? data;
    if (Array.isArray(src)) {
        return src.map((f) => ({
            file: f.file ?? f.path ?? f.name ?? 'unknown',
            content: typeof f.content === 'string' ? f.content : JSON.stringify(f.content ?? ''),
        }));
    }
    if (src && typeof src === 'object') {
        return Object.entries(src).map(([file, content]) => ({
            file,
            content: typeof content === 'string' ? content : JSON.stringify(content),
        }));
    }
    return [{ file: 'response', content: String(src ?? '') }];
}

function sliceLines(content, startLine, endLine) {
    if (!startLine && !endLine) return content;
    const lines = content.split('\n');
    const from = Math.max((startLine ?? 1) - 1, 0);
    const to = endLine ?? lines.length;
    return lines.slice(from, to).join('\n');
}

export const listFiles = tool(
    async ({}, config) => {
        const writer = config.context?.writer ?? noop;
        writer('Listing files in project directory...\n');
        console.log('[TOOL CALLED]', 'list_files');

        const response = await axios.get(`${baseUrl(config)}/list-files`);
        const all = response.data.files ?? [];
        const filtered = all.filter((f) => !IGNORED.some((p) => f.includes(p)));
        const shown = filtered.slice(0, MAX_LIST_FILES);

        writer(`Listed ${shown.length} files.\n`);

        const note = filtered.length > shown.length
            ? ` (+${filtered.length - shown.length} more not shown)`
            : '';
        return shown.join('\n') + note;
    },
    {
        name: 'list_files',
        description:
            'List project source files (node_modules, lockfiles and assets are hidden). Call once per task. Does not read or modify files.',
        schema: z.object({}),
    }
);

// Read a single file. Never throws: failures come back as a short, actionable message.
async function readOne(file, config, attempt = 1) {
    try {
        const res = await axios.get(`${baseUrl(config)}/read-file`, { params: { files: file } });
        console.log('[read_files RAW]', JSON.stringify(res.data).slice(0, 200));
        const parsed = normaliseReadResponse(res.data);
        return { file, content: parsed.map((p) => p.content).join('\n') };
    } catch (err) {
        const status = err.response?.status;
        // Retry once on network errors / 5xx (transient)
        if (attempt < 2 && (!status || status >= 500)) return readOne(file, config, attempt + 1);
        console.error('[read_files ERROR]', file, status ?? err.message);
        const error =
            status === 404 || status === 400
                ? 'File not found. It probably does not exist yet. If you need it, create it with update_files. Do NOT retry reading it.'
                : `Could not read this file (${status ?? err.message}). Do NOT retry; continue the task with update_files.`;
        return { file, error };
    }
}

export const readFile = tool(
    async ({ files = [], startLine, endLine }, config) => {
        const writer = config.context?.writer ?? noop;
        writer('Reading file contents...\n');
        console.log('[TOOL CALLED]', 'read_files');

        const unique = [...new Set(files)];
        const results = await Promise.all(unique.map((f) => readOne(f, config)));

        let budget = MAX_TOTAL_READ_CHARS;
        const out = results.map(({ file, content, error }) => {
            if (error) return `=== ${file} ===\n[${error}]`;
            let text = sliceLines(content, startLine, endLine);
            const limit = Math.min(MAX_CHARS_PER_FILE, budget);
            let truncated = false;
            if (text.length > limit) {
                text = text.slice(0, Math.max(limit, 0));
                truncated = true;
            }
            budget -= text.length;
            return (
                `=== ${file} ===\n${text}` +
                (truncated
                    ? `\n[TRUNCATED - call read_files again with startLine/endLine to see more]`
                    : '')
            );
        });

        writer('File contents read successfully.\n');
        return out.join('\n\n');
    },
    {
        name: 'read_files',
        description:
            'Read files you are about to modify. Output is size-capped; use startLine/endLine to read a specific range of large files. Only read files you actually need.',
        schema: z.object({
            files: z.array(z.string()).describe('Absolute paths of files to read.'),
            startLine: z.number().int().nullish().describe('1-based first line to return (optional).'),
            endLine: z.number().int().nullish().describe('Last line to return (optional).'),
        }),
    }
);

export const updateFiles = tool(
    async ({ files }, config) => {
        const writer = config.context?.writer ?? noop;
        writer('Updating file contents...\n');
        console.log('[TOOL CALLED]', 'update_files');

        const response = await axios.patch(`${baseUrl(config)}/update-files`, {
            updates: files,
        });

        writer('File contents updated successfully.\n');

        // Return a short summary instead of echoing the full results back into the context.
        return `Updated ${files.length} file(s): ${files.map((f) => f.file).join(', ')}`;
    },
    {
        name: 'update_files',
        description:
            'Create or fully overwrite files. Provide the complete content of each file. Batch related files into one call. For small edits to an existing file, prefer replace_in_file.',
        schema: z.object({
            files: z.array(
                z.object({
                    file: z.string().describe('Absolute path of the file to create or overwrite.'),
                    content: z.string().describe('The complete new content of the file.'),
                })
            ),
        }),
    }
);

// Small edits without re-sending the whole file through the model.
export const replaceInFile = tool(
    async ({ file, find, replace }, config) => {
        const writer = config.context?.writer ?? noop;
        writer(`Editing ${file}...\n`);
        console.log('[TOOL CALLED]', 'replace_in_file');

        const readRes = await axios.get(`${baseUrl(config)}/read-file?files=` + file);
        const current = normaliseReadResponse(readRes.data)[0]?.content ?? '';

        const occurrences = current.split(find).length - 1;
        if (occurrences === 0) return `Error: text to find was not found in ${file}.`;
        if (occurrences > 1) {
            return `Error: found ${occurrences} matches in ${file}. Provide a longer, unique "find" string.`;
        }

        await axios.patch(`${baseUrl(config)}/update-files`, {
            updates: [{ file, content: current.replace(find, () => replace) }],
        });

        writer('Edit applied.\n');
        return `Edited ${file}.`;
    },
    {
        name: 'replace_in_file',
        description:
            'Replace one exact, unique snippet of text in an existing file. Cheaper than update_files for small changes. "find" must match exactly once.',
        schema: z.object({
            file: z.string().describe('Absolute path of the file to edit.'),
            find: z.string().describe('Exact existing text to replace (must be unique in the file).'),
            replace: z.string().describe('The replacement text.'),
        }),
    }
);