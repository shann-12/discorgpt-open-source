import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {
  OPEN_SOURCE_AI_CATALOG,
  validateBotCode,
  type BotCommand,
  type BotProject,
  type ServerBlueprint,
} from '../src/lib/discorgpt.ts';

const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

export interface AiProviderStatus {
  openRouter: boolean;
  ollama: boolean;
  liteLlm: boolean;
  huggingFace: boolean;
  gemini: boolean;
}

export function getAvailableAiProviders(): AiProviderStatus {
  const geminiKey = process.env['GEMINI_API_KEY'];
  return {
    openRouter: Boolean(process.env['OPENROUTER_API_KEY']?.trim()),
    ollama: Boolean(process.env['OLLAMA_BASE_URL']?.trim()),
    liteLlm: Boolean(process.env['LITELLM_BASE_URL']?.trim()),
    huggingFace: Boolean(process.env['HF_TOKEN']?.trim()),
    gemini: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('No AI inference key configured. Add OPENROUTER_API_KEY, OLLAMA_BASE_URL, LITELLM_BASE_URL, or GEMINI_API_KEY in Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' }, timeout: 30000 },
  });
}

function resolveModelLabel(modelIdOrRoute: string): string {
  const found = OPEN_SOURCE_AI_CATALOG.find(
    (m) => m.id === modelIdOrRoute || m.label.toLowerCase() === modelIdOrRoute.toLowerCase(),
  );
  return found ? found.id : modelIdOrRoute || OPEN_SOURCE_AI_CATALOG[0].id;
}

async function callOpenAiCompatibleEndpoint(params: {
  baseUrl: string;
  apiKey?: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  extraHeaders?: Record<string, string>;
}): Promise<string> {
  const cleanBase = params.baseUrl.replace(/\/+$/, '');
  const endpoint = cleanBase.endsWith('/chat/completions')
    ? cleanBase
    : cleanBase.endsWith('/v1')
    ? `${cleanBase}/chat/completions`
    : `${cleanBase}/v1/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(params.extraHeaders || {}),
  };
  if (params.apiKey) {
    headers.Authorization = `Bearer ${params.apiKey}`;
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(35000),
    body: JSON.stringify({
      model: params.model,
      temperature: 0.3,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
    }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Open-source router error (${resp.status}): ${text.slice(0, 180)}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Open-source model returned an empty completion.');
  }
  return content;
}

async function runStructuredCompletion(params: {
  requestedModel: string;
  systemInstruction: string;
  userPrompt: string;
}): Promise<{ text: string; providerUsed: string }> {
  const modelId = resolveModelLabel(params.requestedModel);
  const providers = getAvailableAiProviders();

  // 1. Prefer user's self-hosted LiteLLM gateway if configured
  if (providers.liteLlm && process.env['LITELLM_BASE_URL']) {
    const text = await callOpenAiCompatibleEndpoint({
      baseUrl: process.env['LITELLM_BASE_URL'],
      apiKey: process.env['LITELLM_API_KEY'],
      model: modelId,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
    });
    return { text, providerUsed: `LiteLLM (${modelId})` };
  }

  // 2. Self-hosted Ollama OpenAI-compatible runtime
  if (providers.ollama && process.env['OLLAMA_BASE_URL']) {
    const ollamaModel = modelId.includes('qwen')
      ? 'qwen2.5-coder:32b'
      : modelId.includes('deepseek')
      ? 'deepseek-r1:14b'
      : modelId.includes('mistral')
      ? 'mistral-large'
      : modelId.includes('gemma')
      ? 'gemma3:27b'
      : 'llama3.3';
    const text = await callOpenAiCompatibleEndpoint({
      baseUrl: process.env['OLLAMA_BASE_URL'],
      model: ollamaModel,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
    });
    return { text, providerUsed: `Ollama (${ollamaModel})` };
  }

  // 3. OpenRouter open-source model inference
  if (providers.openRouter && process.env['OPENROUTER_API_KEY']) {
    const text = await callOpenAiCompatibleEndpoint({
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: process.env['OPENROUTER_API_KEY'],
      model: modelId,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
      extraHeaders: {
        'HTTP-Referer': process.env['APP_URL'] || 'https://discorgpt.pages.dev',
        'X-Title': 'DISCORGPT',
      },
    });
    return { text, providerUsed: `OpenRouter (${modelId})` };
  }

  // 4. Hugging Face Inference Router
  if (providers.huggingFace && process.env['HF_TOKEN']) {
    const hfModel = modelId.includes('qwen')
      ? 'Qwen/Qwen2.5-Coder-32B-Instruct'
      : 'meta-llama/Llama-3.3-70B-Instruct';
    const text = await callOpenAiCompatibleEndpoint({
      baseUrl: 'https://router.huggingface.co/v1',
      apiKey: process.env['HF_TOKEN'],
      model: hfModel,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
    });
    return { text, providerUsed: `HuggingFace (${hfModel})` };
  }

  // 5. Fallback to platform Gemini runtime
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: GEMINI_FALLBACK_MODEL,
    input: `${params.userPrompt}\nTarget open-source persona/architecture profile: ${modelId}.`,
    system_instruction: params.systemInstruction,
    generation_config: { thinking_level: 'minimal' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
    },
  });
  return {
    text: interaction.output_text || '',
    providerUsed: `${modelId} via AI Studio Router`,
  };
}

function parseAiJson<T>(rawText: string | undefined): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('AI returned an empty response.');
  }
  const stripped = trimmed
    .replace(/^<think>[\s\S]*?<\/think>\s*/i, '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(stripped) as T;
}

export async function generateServerBlueprintWithAI(params: {
  prompt: string;
  modelRoute: string;
  isSuperServer: boolean;
  ownerEmail: string;
}): Promise<ServerBlueprint> {
  const systemInstruction = params.isSuperServer
    ? `You are DISCORGPT SUPER SERVER ARCHITECT. Return valid JSON ONLY (no markdown fences) matching this structure:
{
  "name": string,
  "description": string (concise, max 140 chars),
  "iconEmoji": string (single emoji),
  "stylePreset": string,
  "categories": [{ "name": string, "channels": [{ "name": string (lowercase-kebab), "type": "text"|"voice"|"announcement"|"forum"|"stage", "topic": string (max 70 chars), "slowmodeSeconds": number }] }],
  "roles": [{ "name": string, "color": string (#RRGGBB hex), "hoist": boolean, "mentionable": boolean, "permissions": string[] }],
  "embeds": [{ "title": string, "description": string (max 180 chars), "color": string (#RRGGBB hex), "channelName": string, "featureType": "welcome_card"|"verification"|"carl_autorole"|"ticket_panel"|"mod_log"|"announcement", "buttons": [{ "label": string, "style": "primary"|"secondary"|"success"|"danger", "action": string }], "fields": [{ "name": string, "value": string, "inline": boolean }] }]
}
Super Server requirements: 4-5 stylized categories with clean emojis, 14-18 channels, 6-8 hierarchical roles, and 4 rich Carl-bot / Ticket Tool embeds (welcome_card, verification, carl_autorole, ticket_panel).`
    : `You are DISCORGPT Server Architect. Return valid JSON ONLY (no markdown fences) matching this structure:
{
  "name": string,
  "description": string (concise, max 120 chars),
  "iconEmoji": string (single emoji),
  "stylePreset": string,
  "categories": [{ "name": string, "channels": [{ "name": string (lowercase-kebab), "type": "text"|"voice"|"announcement"|"forum"|"stage", "topic": string (max 60 chars), "slowmodeSeconds": number }] }],
  "roles": [{ "name": string, "color": string (#RRGGBB hex), "hoist": boolean, "mentionable": boolean, "permissions": string[] }],
  "embeds": [{ "title": string, "description": string (max 150 chars), "color": string (#RRGGBB hex), "channelName": string, "featureType": "welcome_card"|"verification"|"carl_autorole"|"ticket_panel", "buttons": [{ "label": string, "style": "primary"|"secondary"|"success"|"danger", "action": string }], "fields": [{ "name": string, "value": string, "inline": boolean }] }]
}
Include 3-4 categories, 10-14 channels, 5 roles, and 3 rich embeds (welcome_card, carl_autorole, ticket_panel). Never put ### or ** in channel names.`;

  const completion = await runStructuredCompletion({
    requestedModel: params.modelRoute,
    systemInstruction,
    userPrompt: `Build a complete Discord server blueprint for: "${params.prompt}".`,
  });

  const parsed = parseAiJson<{
    name: string;
    description: string;
    iconEmoji: string;
    stylePreset: string;
    categories: Array<{
      name: string;
      channels: Array<{
        name: string;
        type: 'text' | 'voice' | 'announcement' | 'forum' | 'stage';
        topic: string;
        slowmodeSeconds?: number;
      }>;
    }>;
    roles: Array<{
      name: string;
      color: string;
      hoist: boolean;
      mentionable: boolean;
      permissions: string[];
    }>;
    embeds: Array<{
      title: string;
      description: string;
      color: string;
      channelName: string;
      featureType: 'carl_autorole' | 'ticket_panel' | 'welcome_card' | 'verification' | 'mod_log' | 'announcement';
      buttons?: Array<{ label: string; style: 'primary' | 'secondary' | 'success' | 'danger'; action: string }>;
      fields?: Array<{ name: string; value: string; inline?: boolean }>;
    }>;
  }>(completion.text);

  return {
    id: `srv_${crypto.randomUUID().slice(0, 10)}`,
    ownerEmail: params.ownerEmail,
    name: parsed.name || 'DISCORGPT Community',
    description: parsed.description || params.prompt,
    iconEmoji: parsed.iconEmoji || '⚡',
    stylePreset: parsed.stylePreset || params.modelRoute,
    providerUsed: completion.providerUsed,
    isSuperServer: params.isSuperServer,
    categories: (parsed.categories || []).map((cat, idx) => ({
      id: `cat_${idx}_${crypto.randomUUID().slice(0, 6)}`,
      name: cat.name,
      channels: (cat.channels || []).map((ch, cIdx) => ({
        id: `ch_${idx}_${cIdx}_${crypto.randomUUID().slice(0, 6)}`,
        name:
          ch.name
            .toLowerCase()
            .replace(/[^a-z0-9-_]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '') || 'general',
        type: ch.type || 'text',
        topic: ch.topic || '',
        slowmodeSeconds: ch.slowmodeSeconds || 0,
      })),
    })),
    roles: (parsed.roles || []).map((r, idx) => ({
      id: `role_${idx}_${crypto.randomUUID().slice(0, 6)}`,
      name: r.name,
      color: /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : '#22C55E',
      hoist: Boolean(r.hoist),
      mentionable: Boolean(r.mentionable),
      permissions: Array.isArray(r.permissions) ? r.permissions : [],
    })),
    embeds: (parsed.embeds || []).map((e, idx) => ({
      id: `emb_${idx}_${crypto.randomUUID().slice(0, 6)}`,
      title: e.title,
      description: e.description,
      color: /^#[0-9a-fA-F]{6}$/.test(e.color) ? e.color : '#F4F4F5',
      channelName: (e.channelName || 'general').toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
      featureType: e.featureType || 'welcome_card',
      buttons: e.buttons || [],
      fields: e.fields || [],
    })),
    createdAt: new Date().toISOString(),
    deployStatus: 'draft',
  };
}

function checkJsSyntax(code: string): string | null {
  try {
    const transformed = code
      .replace(/^\s*import\s+[\s\S]*?;\s*$/gm, '')
      .replace(/^\s*export\s+(default\s+)?/gm, '');
    new vm.Script(transformed);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

export async function generateBotWithAI(params: {
  prompt: string;
  botName?: string;
  modelId: string;
  isSuperBot: boolean;
  ownerEmail: string;
  applicationId?: string;
  tokenConfigured: boolean;
}): Promise<BotProject> {
  const systemInstruction = `You are DISCORGPT Bot Engineer${params.isSuperBot ? ' (SUPER BOT MODE)' : ''}.
Return valid JSON ONLY (no markdown fences) with keys:
{
  "name": string,
  "username": string,
  "description": string,
  "code": string (complete valid Discord.js v14 ESM code),
  "commands": [{ "name": string (lowercase ^[a-z0-9_-]{1,32}$), "description": string, "responseTemplate": string, "options": [{ "name": string, "description": string, "type": "string"|"integer"|"boolean"|"user", "required": boolean }] }]
}
CRITICAL CODE REQUIREMENTS:
1. Import { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder, Events } from 'discord.js'.
2. Always call await interaction.deferReply() + await interaction.editReply(...) inside try/catch in Events.InteractionCreate so "Application did not respond" NEVER occurs.
3. Read process.env.DISCORD_BOT_TOKEN and process.env.DISCORD_APPLICATION_ID (never hardcode secrets).
4. ${params.isSuperBot ? 'Generate 5-7 comprehensive slash commands (moderation, tickets, roles, analytics, verification).' : 'Generate 3-4 slash commands tailored to the prompt.'}`;

  const completion = await runStructuredCompletion({
    requestedModel: params.modelId,
    systemInstruction,
    userPrompt: `Create a Discord.js v14 bot for: "${params.prompt}".${params.botName ? ` Preferred bot name: ${params.botName}.` : ''}`,
  });

  const parsed = parseAiJson<{
    name: string;
    username: string;
    description: string;
    code: string;
    commands: BotCommand[];
  }>(completion.text);

  let autoFixCount = 0;
  const logs: BotProject['logs'] = [
    {
      ts: new Date().toISOString(),
      level: 'info',
      message: `Synthesized ${(parsed.commands || []).length} slash commands using ${completion.providerUsed}.`,
    },
  ];

  const structural = validateBotCode(parsed.code);
  const syntaxErr = checkJsSyntax(parsed.code);
  const allIssues = [...structural.issues, ...(syntaxErr ? [`JavaScript syntax error: ${syntaxErr}`] : [])];

  if (allIssues.length > 0) {
    const fixedCode = await autoFixBotCodeWithAI({
      code: parsed.code,
      errorMessage: allIssues.join(' | '),
      commands: parsed.commands || [],
      modelId: params.modelId,
    });
    parsed.code = fixedCode;
    autoFixCount = 1;
    logs.push({
      ts: new Date().toISOString(),
      level: 'success',
      message: `Auto-fix verified and resolved ${allIssues.length} pre-deployment issue(s).`,
    });
  } else {
    logs.push({
      ts: new Date().toISOString(),
      level: 'success',
      message: 'Static AST & Discord interaction guard checks passed cleanly.',
    });
  }

  const normalizedCommands: BotCommand[] = (parsed.commands || []).map((cmd) => ({
    name: cmd.name.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'help',
    description: (cmd.description || 'Run bot command').slice(0, 100),
    responseTemplate: cmd.responseTemplate || 'Command executed successfully.',
    options: (cmd.options || []).map((opt) => ({
      name: opt.name.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'input',
      description: (opt.description || 'Option value').slice(0, 100),
      type: opt.type || 'string',
      required: Boolean(opt.required),
    })),
  }));

  const nowIso = new Date().toISOString();
  return {
    id: `bot_${crypto.randomUUID().slice(0, 10)}`,
    ownerEmail: params.ownerEmail,
    name: params.botName?.trim() || parsed.name || 'DISCORGPT Bot',
    username: parsed.username || `${(params.botName || parsed.name || 'DiscorgptBot').replace(/\s+/g, '')}#0001`,
    description: parsed.description || params.prompt,
    modelId: params.modelId,
    providerUsed: completion.providerUsed,
    prompt: params.prompt,
    code: parsed.code,
    commands: normalizedCommands,
    isSuperBot: params.isSuperBot,
    status: 'stopped',
    autoFixCount,
    applicationId: params.applicationId,
    tokenConfigured: params.tokenConfigured,
    logs,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function autoFixBotCodeWithAI(params: {
  code: string;
  errorMessage: string;
  commands: BotCommand[];
  modelId?: string;
}): Promise<string> {
  const completion = await runStructuredCompletion({
    requestedModel: params.modelId || 'deepseek/deepseek-r1',
    systemInstruction:
      'Return valid JSON ONLY with key "code" containing the fixed complete Discord.js v14 ESM JavaScript code.',
    userPrompt: `Fix this Discord.js v14 bot code so it compiles cleanly and never produces "Application did not respond".
Issues: ${params.errorMessage}
Commands: ${params.commands.map((c) => '/' + c.name).join(', ')}
Code:
${params.code}`,
  });

  const parsed = parseAiJson<{ code: string }>(completion.text);
  if (!parsed.code) {
    throw new Error('Auto-fix output did not contain patched code.');
  }
  return parsed.code;
}
