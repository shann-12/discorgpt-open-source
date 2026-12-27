export type UserRole = 'user' | 'max' | 'owner';
export type AccountStatus = 'active' | 'restricted' | 'banned';

export type AppRoute =
  | '/'
  | '/explore'
  | '/developer'
  | '/pricing'
  | '/dashboard'
  | '/dashboard/servers'
  | '/dashboard/bots'
  | '/dashboard/developer'
  | '/dashboard/billing'
  | '/dashboard/admin';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  discordId?: string;
  discordUsername?: string;
  avatarUrl?: string;
  role: UserRole;
  status: AccountStatus;
  credits: number;
  monthlyLimit: number;
  unlimitedCredits: boolean;
  resetAt: string;
  hasMaxBadge: boolean;
  hasOwnerBadge: boolean;
  createdAt: string;
  lastSeenAt: string;
}

export interface ServerChannel {
  id: string;
  name: string;
  type: 'text' | 'voice' | 'announcement' | 'forum' | 'stage';
  topic: string;
  slowmodeSeconds?: number;
  privateRoles?: string[];
}

export interface ServerCategory {
  id: string;
  name: string;
  channels: ServerChannel[];
}

export interface ServerRole {
  id: string;
  name: string;
  color: string;
  hoist: boolean;
  mentionable: boolean;
  permissions: string[];
}

export interface AutomationButton {
  label: string;
  style: 'primary' | 'secondary' | 'success' | 'danger';
  action: string;
}

export interface AutomationEmbed {
  id: string;
  title: string;
  description: string;
  color: string;
  channelName: string;
  featureType:
    | 'carl_autorole'
    | 'ticket_panel'
    | 'welcome_card'
    | 'verification'
    | 'mod_log'
    | 'announcement';
  imageUrl?: string;
  buttons?: AutomationButton[];
  fields?: { name: string; value: string; inline?: boolean }[];
}

export interface ServerBlueprint {
  id: string;
  ownerEmail: string;
  name: string;
  description: string;
  iconEmoji: string;
  stylePreset: string;
  providerUsed?: string;
  isSuperServer: boolean;
  categories: ServerCategory[];
  roles: ServerRole[];
  embeds: AutomationEmbed[];
  createdAt: string;
  deployedGuildId?: string;
  deployStatus: 'draft' | 'deployed';
  lastDeploySummary?: string;
}

export interface BotCommandOption {
  name: string;
  description: string;
  type: 'string' | 'integer' | 'boolean' | 'user';
  required?: boolean;
}

export interface BotCommand {
  name: string;
  description: string;
  options?: BotCommandOption[];
  responseTemplate: string;
}

export interface BotLogEntry {
  ts: string;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}

export interface BotProject {
  id: string;
  ownerEmail: string;
  name: string;
  username: string;
  avatarUrl?: string;
  description: string;
  modelId: string;
  providerUsed?: string;
  prompt: string;
  code: string;
  commands: BotCommand[];
  isSuperBot: boolean;
  status: 'stopped' | 'running' | 'error' | 'deployed';
  lastError?: string;
  autoFixCount: number;
  applicationId?: string;
  tokenConfigured: boolean;
  pingMs?: number;
  guildCount?: number;
  logs: BotLogEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface OpenSourceRepo {
  id: string;
  name: string;
  category: 'model' | 'discord-skill';
  repoPath: string;
  url: string;
  summary: string;
  roleInPlatform: string;
}

export interface OpenSourceModelOption {
  id: string;
  label: string;
  family: string;
  routerHint: string;
  specialty: string;
}

export const OPEN_SOURCE_AI_CATALOG: OpenSourceModelOption[] = [
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    label: 'Llama 3.3 70B',
    family: 'Meta Open Weights',
    routerHint: 'Ollama / OpenRouter / LiteLLM',
    specialty: 'Balanced guild & command architecture',
  },
  {
    id: 'qwen/qwen-2.5-coder-32b-instruct',
    label: 'Qwen 2.5 Coder 32B',
    family: 'Alibaba Qwen',
    routerHint: 'Ollama / 9Router / LiteLLM',
    specialty: 'Discord.js v14 synthesis & AST repair',
  },
  {
    id: 'deepseek/deepseek-r1',
    label: 'DeepSeek R1',
    family: 'DeepSeek Open Reasoning',
    routerHint: 'OpenRouter / OmniRoute',
    specialty: 'Multi-step permissions & auto-fix reasoning',
  },
  {
    id: 'mistralai/mistral-large-2411',
    label: 'Mistral Large',
    family: 'Mistral AI',
    routerHint: 'LiteLLM / Dify Workflow',
    specialty: 'Fast structured embed & ticket design',
  },
  {
    id: 'google/gemma-3-27b-it',
    label: 'Gemma 3 27B',
    family: 'Google Open Weights',
    routerHint: 'Ollama / Open WebUI / HF',
    specialty: 'Lightweight high-speed Discord blueprints',
  },
];

export const FREE_MONTHLY_CREDITS = 500;
export const MAX_MONTHLY_CREDITS = 10000;
export const MAX_PRICE_USD = 2000;

export const ACTION_COSTS = {
  generateServer: 45,
  generateSuperServer: 120,
  generateBot: 65,
  generateSuperBot: 180,
  autoFixBot: 15,
  deployLive: 20,
} as const;

export const OPEN_SOURCE_MODELS: OpenSourceRepo[] = [
  {
    id: 'ollama',
    name: 'Ollama',
    category: 'model',
    repoPath: 'ollama/ollama',
    url: 'https://github.com/ollama/ollama',
    summary: 'Local open-weight LLM runtime powering self-hosted Llama, Qwen, and Mistral execution.',
    roleInPlatform: 'Local Model Runtime',
  },
  {
    id: 'dify',
    name: 'Dify',
    category: 'model',
    repoPath: 'langgenius/dify',
    url: 'https://github.com/langgenius/dify',
    summary: 'Visual LLM workflow orchestration engine for multi-step Discord automation pipelines.',
    roleInPlatform: 'Agentic Workflow Graph',
  },
  {
    id: 'open-webui',
    name: 'Open WebUI',
    category: 'model',
    repoPath: 'open-webui/open-webui',
    url: 'https://github.com/open-webui/open-webui',
    summary: 'Extensible multi-model chat workspace interface compatible with OpenAI & Ollama backends.',
    roleInPlatform: 'Workspace Chat Shell',
  },
  {
    id: 'omniroute',
    name: 'OmniRoute',
    category: 'model',
    repoPath: 'cheaper-inference/OmniRoute',
    url: 'https://github.com/cheaper-inference/OmniRoute',
    summary: 'Intelligent model routing proxy balancing inference latency, cost, and provider failover.',
    roleInPlatform: 'Smart Inference Router',
  },
  {
    id: 'lobehub',
    name: 'LobeHub',
    category: 'model',
    repoPath: 'lobehub/lobehub',
    url: 'https://github.com/lobehub/lobehub',
    summary: 'Modern multi-provider AI agent framework with plugin tooling and structured artifacts.',
    roleInPlatform: 'Plugin & Artifact UI',
  },
  {
    id: 'litellm',
    name: 'LiteLLM',
    category: 'model',
    repoPath: 'BerriAI/litellm',
    url: 'https://github.com/BerriAI/litellm',
    summary: 'Unified gateway normalizing 100+ foundation models behind a single completion interface.',
    roleInPlatform: 'Unified Model Gateway',
  },
  {
    id: '9router',
    name: '9Router',
    category: 'model',
    repoPath: 'decolua/9router',
    url: 'https://github.com/decolua/9router',
    summary: 'High-throughput model dispatcher routing code-synthesis and reasoning prompts.',
    roleInPlatform: 'Code Synthesis Router',
  },
];

export const DISCORD_SKILL_REPOS: OpenSourceRepo[] = [
  {
    id: 'hunteroi-generator',
    name: 'discord-server-generator',
    category: 'discord-skill',
    repoPath: 'HunteRoi/discord-server-generator',
    url: 'https://github.com/HunteRoi/discord-server-generator',
    summary: 'Automated Discord guild hierarchy, channel category, and permission blueprint generator.',
    roleInPlatform: 'Guild Schema Pattern',
  },
  {
    id: 'enyzelle-creator',
    name: 'Discord-Bot-Creator',
    category: 'discord-skill',
    repoPath: 'Enyzelle/Discord-Bot-Creator',
    url: 'https://github.com/Enyzelle/Discord-Bot-Creator',
    summary: 'Modular Discord bot scaffolding engine for slash commands and event listeners.',
    roleInPlatform: 'Bot Scaffolding Core',
  },
  {
    id: 'tfagaming-v14',
    name: 'DiscordJS-V14-Bot-Template',
    category: 'discord-skill',
    repoPath: 'TFAGaming/DiscordJS-V14-Bot-Template',
    url: 'https://github.com/TFAGaming/DiscordJS-V14-Bot-Template',
    summary: 'Production Discord.js v14 handler architecture for slash commands, buttons, and modals.',
    roleInPlatform: 'JS Runtime Architecture',
  },
  {
    id: 'kkrypt0nn-python',
    name: 'Python-Discord-Bot-Template',
    category: 'discord-skill',
    repoPath: 'kkrypt0nn/Python-Discord-Bot-Template',
    url: 'https://github.com/kkrypt0nn/Python-Discord-Bot-Template',
    summary: 'Async cog-based Python Discord template with structured command synchronization.',
    roleInPlatform: 'Python Cog Reference',
  },
  {
    id: 'v3-discordmcp',
    name: 'discordmcp',
    category: 'discord-skill',
    repoPath: 'v-3/discordmcp',
    url: 'https://github.com/v-3/discordmcp',
    summary: 'Model Context Protocol bridge enabling AI agents to inspect and manage Discord guilds.',
    roleInPlatform: 'MCP Guild Bridge',
  },
  {
    id: 'cappyeo-discord-mcp',
    name: 'discord-mcp',
    category: 'discord-skill',
    repoPath: 'cappyeo/discord-mcp',
    url: 'https://github.com/cappyeo/discord-mcp',
    summary: 'Tool-calling Discord MCP server for message dispatch, channel reads, and role operations.',
    roleInPlatform: 'MCP Tool Execution',
  },
  {
    id: 'ethanplusai-generator',
    name: 'discord-server-generator',
    category: 'discord-skill',
    repoPath: 'ethanplusai/discord-server-generator',
    url: 'https://github.com/ethanplusai/discord-server-generator',
    summary: 'Prompt-driven Discord community layout generator with themed channel structures.',
    roleInPlatform: 'Prompt-to-Guild Engine',
  },
];

export interface CurrencyEstimate {
  currencyCode: string;
  countryLabel: string;
  amount: number;
  formatted: string;
  usdReference: string;
}

const CURRENCY_TABLE: Record<string, { code: string; rate: number; label: string }> = {
  PH: { code: 'PHP', rate: 58.2, label: 'Philippines' },
  US: { code: 'USD', rate: 1, label: 'United States' },
  GB: { code: 'GBP', rate: 0.79, label: 'United Kingdom' },
  CA: { code: 'CAD', rate: 1.38, label: 'Canada' },
  AU: { code: 'AUD', rate: 1.56, label: 'Australia' },
  JP: { code: 'JPY', rate: 154, label: 'Japan' },
  KR: { code: 'KRW', rate: 1370, label: 'South Korea' },
  IN: { code: 'INR', rate: 84.5, label: 'India' },
  SG: { code: 'SGD', rate: 1.34, label: 'Singapore' },
  DE: { code: 'EUR', rate: 0.92, label: 'Eurozone' },
  FR: { code: 'EUR', rate: 0.92, label: 'Eurozone' },
  ES: { code: 'EUR', rate: 0.92, label: 'Eurozone' },
  IT: { code: 'EUR', rate: 0.92, label: 'Eurozone' },
  NL: { code: 'EUR', rate: 0.92, label: 'Eurozone' },
  BR: { code: 'BRL', rate: 5.75, label: 'Brazil' },
  MX: { code: 'MXN', rate: 19.8, label: 'Mexico' },
  ID: { code: 'IDR', rate: 15850, label: 'Indonesia' },
  MY: { code: 'MYR', rate: 4.45, label: 'Malaysia' },
  TH: { code: 'THB', rate: 34.5, label: 'Thailand' },
  VN: { code: 'VND', rate: 25400, label: 'Vietnam' },
  AE: { code: 'AED', rate: 3.67, label: 'United Arab Emirates' },
};

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Asia/Manila': 'PH',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Singapore': 'SG',
  'Asia/Jakarta': 'ID',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Bangkok': 'TH',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Dubai': 'AE',
  'Europe/London': 'GB',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
};

export function detectLocalCurrencyPrice(
  locale = 'en-US',
  timeZone = '',
  usdAmount = MAX_PRICE_USD
): CurrencyEstimate {
  let countryCode = 'US';

  if (timeZone && TIMEZONE_TO_COUNTRY[timeZone]) {
    countryCode = TIMEZONE_TO_COUNTRY[timeZone];
  } else {
    const regionMatch = locale.match(/[-_]([A-Z]{2})\b/i);
    if (regionMatch && CURRENCY_TABLE[regionMatch[1].toUpperCase()]) {
      countryCode = regionMatch[1].toUpperCase();
    }
  }

  const entry = CURRENCY_TABLE[countryCode] ?? CURRENCY_TABLE.US;
  const converted = Math.round(usdAmount * entry.rate);

  let formatted = `$${usdAmount.toLocaleString('en-US')}`;
  try {
    formatted = new Intl.NumberFormat(locale || 'en-US', {
      style: 'currency',
      currency: entry.code,
      maximumFractionDigits: 0,
    }).format(converted);
  } catch {
    formatted = `${entry.code} ${converted.toLocaleString('en-US')}`;
  }

  return {
    currencyCode: entry.code,
    countryLabel: entry.label,
    amount: converted,
    formatted,
    usdReference: `$${usdAmount.toLocaleString('en-US')} USD`,
  };
}

export function getNextMonthlyResetIso(fromDate = new Date()): string {
  const next = new Date(Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth() + 1, 1, 0, 0, 0));
  return next.toISOString();
}

export function applyMonthlyCreditReset(user: UserProfile, now = new Date()): UserProfile {
  if (user.unlimitedCredits || user.role === 'owner') {
    return {
      ...user,
      unlimitedCredits: true,
      hasMaxBadge: true,
      hasOwnerBadge: true,
      credits: 999999999,
      monthlyLimit: 999999999,
    };
  }

  const resetDate = new Date(user.resetAt);
  if (Number.isNaN(resetDate.getTime()) || now >= resetDate) {
    const limit = user.role === 'max' ? MAX_MONTHLY_CREDITS : FREE_MONTHLY_CREDITS;
    return {
      ...user,
      credits: limit,
      monthlyLimit: limit,
      resetAt: getNextMonthlyResetIso(now),
    };
  }

  return user;
}

export function deductCredits(
  user: UserProfile,
  cost: number
): { ok: true; user: UserProfile } | { ok: false; error: string } {
  if (user.status === 'banned') {
    return { ok: false, error: 'Account is banned by an administrator.' };
  }
  if (user.status === 'restricted') {
    return { ok: false, error: 'Account is restricted from running AI generations.' };
  }
  if (user.unlimitedCredits || user.role === 'owner') {
    return { ok: true, user };
  }
  if (user.credits < cost) {
    return {
      ok: false,
      error: `Insufficient credits (${user.credits} available, ${cost} required). Wait for your monthly reset or upgrade to DISCORGPT MAX.`,
    };
  }
  return {
    ok: true,
    user: {
      ...user,
      credits: user.credits - cost,
    },
  };
}

export function sanitizePromptInput(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = raw
    .replace(/[#*`~]{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned.length < 4) {
    return {
      ok: false,
      error: 'Enter a clear plain-language description (at least 4 characters, without markdown symbols like ### or **).',
    };
  }

  if (cleaned.length > 2000) {
    return {
      ok: false,
      error: 'Prompt is too long. Keep your specification under 2,000 characters.',
    };
  }

  return { ok: true, value: cleaned };
}

export interface BotValidationResult {
  valid: boolean;
  issues: string[];
}

export function validateBotCode(code: string): BotValidationResult {
  const issues: string[] = [];
  if (!code || code.trim().length < 40) {
    issues.push('Bot source code is empty or incomplete.');
    return { valid: false, issues };
  }

  if (!code.includes('discord.js')) {
    issues.push('Missing discord.js v14 import.');
  }
  if (!code.includes('GatewayIntentBits')) {
    issues.push('Missing GatewayIntentBits configuration on Client.');
  }
  if (!code.includes('deferReply') && !code.includes('reply(')) {
    issues.push('Missing interaction.deferReply() or interaction.reply(), which causes "Application did not respond".');
  }
  if (!code.includes('interactionCreate')) {
    issues.push('Missing interactionCreate listener.');
  }
  if (/process\.exit\s*\(/.test(code)) {
    issues.push('Bot code must not call process.exit() inside runtime handlers.');
  }

  let braces = 0;
  let parens = 0;
  for (const ch of code) {
    if (ch === '{') braces++;
    if (ch === '}') braces--;
    if (ch === '(') parens++;
    if (ch === ')') parens--;
    if (braces < 0 || parens < 0) {
      issues.push('Unbalanced delimiter detected in generated code.');
      break;
    }
  }
  if (braces !== 0 || parens !== 0) {
    issues.push('Unclosed block or parentheses in generated code.');
  }

  return { valid: issues.length === 0, issues };
}

export function buildDiscordInviteUrl(applicationId: string): string {
  const cleanId = applicationId.replace(/[^0-9]/g, '');
  if (!cleanId) return '';
  return `https://discord.com/oauth2/authorize?client_id=${cleanId}&permissions=8&scope=bot%20applications.commands`;
}

export function formatDaysUntilReset(resetAtIso: string, now = new Date()): string {
  const reset = new Date(resetAtIso);
  const diffMs = Math.max(0, reset.getTime() - now.getTime());
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return 'Resets today';
  if (days === 1) return 'Resets in 1 day';
  return `Resets in ${days} days`;
}

export function normalizeAppRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/':
      return '/';
    case '/explore':
      return '/explore';
    case '/developer':
      return '/developer';
    case '/pricing':
      return '/pricing';
    case '/dashboard':
    case '/dashboard/servers':
      return clean === '/dashboard/servers' ? '/dashboard/servers' : '/dashboard';
    case '/dashboard/bots':
      return '/dashboard/bots';
    case '/dashboard/developer':
      return '/dashboard/developer';
    case '/dashboard/billing':
      return '/dashboard/billing';
    case '/dashboard/admin':
      return '/dashboard/admin';
    default:
      return '/';
  }
}

export function sanitizeGithubRepoName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
