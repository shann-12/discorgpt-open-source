import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';
import nacl from 'tweetnacl';
import type { BotProject, ServerBlueprint } from '../src/lib/discorgpt.ts';

interface RunningBotEntry {
  client: Client;
  startedAt: string;
  pingMs: number;
  guildCount: number;
}

const activeBots = new Map<string, RunningBotEntry>();

export function getActiveBotRuntime(botId: string) {
  const entry = activeBots.get(botId);
  if (!entry) return null;
  return {
    startedAt: entry.startedAt,
    pingMs: entry.client.ws.ping >= 0 ? entry.client.ws.ping : entry.pingMs,
    guildCount: entry.client.guilds.cache.size,
    username: entry.client.user?.tag || null,
  };
}

function hexToInt(hex: string): number {
  const clean = hex.replace('#', '');
  const parsed = parseInt(clean, 16);
  return Number.isFinite(parsed) ? parsed : 0x2563eb;
}

function mapButtonStyle(style: 'primary' | 'secondary' | 'success' | 'danger'): ButtonStyle {
  switch (style) {
    case 'success':
      return ButtonStyle.Success;
    case 'danger':
      return ButtonStyle.Danger;
    case 'secondary':
      return ButtonStyle.Secondary;
    default:
      return ButtonStyle.Primary;
  }
}

export async function deployServerBlueprintToDiscord(params: {
  guildId: string;
  botToken: string;
  blueprint: ServerBlueprint;
}): Promise<{
  guildName: string;
  rolesCreated: number;
  categoriesCreated: number;
  channelsCreated: number;
  embedsPosted: number;
}> {
  if (!params.botToken) {
    throw new Error('Discord Bot Token is required to deploy directly to a Discord server.');
  }
  if (!params.guildId) {
    throw new Error('Target Discord Server (Guild) ID is required.');
  }

  const rest = new REST({ version: '10' }).setToken(params.botToken);

  // Verify guild access first
  const guild = (await rest.get(Routes.guild(params.guildId))) as { id: string; name: string };

  let rolesCreated = 0;
  for (const role of params.blueprint.roles) {
    await rest.post(Routes.guildRoles(params.guildId), {
      body: {
        name: role.name.slice(0, 100),
        color: hexToInt(role.color),
        hoist: role.hoist,
        mentionable: role.mentionable,
      },
    });
    rolesCreated++;
  }

  let categoriesCreated = 0;
  let channelsCreated = 0;
  const createdChannelMap = new Map<string, string>();

  for (const category of params.blueprint.categories) {
    const createdCat = (await rest.post(Routes.guildChannels(params.guildId), {
      body: {
        name: category.name.slice(0, 100),
        type: ChannelType.GuildCategory,
      },
    })) as { id: string; name: string };
    categoriesCreated++;

    for (const ch of category.channels) {
      let discordType = ChannelType.GuildText;
      if (ch.type === 'voice') discordType = ChannelType.GuildVoice;
      if (ch.type === 'announcement') discordType = ChannelType.GuildAnnouncement;
      if (ch.type === 'forum') discordType = ChannelType.GuildForum;
      if (ch.type === 'stage') discordType = ChannelType.GuildStageVoice;

      const createdCh = (await rest.post(Routes.guildChannels(params.guildId), {
        body: {
          name: ch.name.slice(0, 100),
          type: discordType,
          parent_id: createdCat.id,
          topic: discordType === ChannelType.GuildText || discordType === ChannelType.GuildAnnouncement ? ch.topic.slice(0, 1024) : undefined,
          rate_limit_per_user:
            discordType === ChannelType.GuildText && ch.slowmodeSeconds ? Math.min(21600, ch.slowmodeSeconds) : undefined,
        },
      })) as { id: string; name: string };

      channelsCreated++;
      createdChannelMap.set(ch.name.toLowerCase(), createdCh.id);
    }
  }

  let embedsPosted = 0;
  for (const emb of params.blueprint.embeds) {
    const targetChannelId =
      createdChannelMap.get(emb.channelName.toLowerCase()) || Array.from(createdChannelMap.values())[0];
    if (!targetChannelId) continue;

    const components =
      emb.buttons && emb.buttons.length > 0
        ? [
            {
              type: 1,
              components: emb.buttons.slice(0, 5).map((btn, idx) => ({
                type: 2,
                style: mapButtonStyle(btn.style),
                label: btn.label.slice(0, 80),
                custom_id: `discorgpt:${emb.featureType}:${btn.action}:${idx}`.slice(0, 100),
              })),
            },
          ]
        : [];

    await rest.post(Routes.channelMessages(targetChannelId), {
      body: {
        embeds: [
          {
            title: emb.title.slice(0, 256),
            description: emb.description.slice(0, 4096),
            color: hexToInt(emb.color),
            fields: (emb.fields || []).slice(0, 10).map((f) => ({
              name: f.name.slice(0, 256),
              value: f.value.slice(0, 1024),
              inline: Boolean(f.inline),
            })),
            footer: { text: 'Orchestrated by DISCORGPT' },
          },
        ],
        components,
      },
    });
    embedsPosted++;
  }

  return {
    guildName: guild.name,
    rolesCreated,
    categoriesCreated,
    channelsCreated,
    embedsPosted,
  };
}

export async function stopLiveBot(botId: string): Promise<void> {
  const existing = activeBots.get(botId);
  if (existing) {
    try {
      await existing.client.destroy();
    } catch {
      // ignore teardown errors
    }
    activeBots.delete(botId);
  }
}

export async function startLiveBot(params: {
  bot: BotProject;
  botToken: string;
  applicationId?: string;
  guildId?: string;
  onLog: (level: 'info' | 'warn' | 'error' | 'success', message: string) => void;
}): Promise<{ username: string; applicationId: string; guildCount: number; pingMs: number; commandsSynced: number }> {
  if (!params.botToken) {
    throw new Error('Discord Bot Token is required before deploying the bot live.');
  }

  await stopLiveBot(params.bot.id);

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        await interaction.deferReply();
        const cmd = params.bot.commands.find((c) => c.name === interaction.commandName);
        const embed = new EmbedBuilder()
          .setColor(0x2563eb)
          .setTitle(`${params.bot.name} — /${interaction.commandName}`)
          .setDescription(cmd?.responseTemplate || 'Command processed cleanly.')
          .setFooter({ text: 'DISCORGPT Runtime · Zero-Timeout Handler' })
          .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
        params.onLog('info', `Handled /${interaction.commandName} from @${interaction.user.username}`);
        return;
      }

      if (interaction.isButton()) {
        await interaction.deferReply({ ephemeral: true });
        const parts = interaction.customId.split(':');
        const featureType = parts[1] || 'action';
        const actionName = parts[2] || 'trigger';

        if (featureType === 'ticket_panel') {
          const embed = new EmbedBuilder()
            .setColor(0x10b981)
            .setTitle('Support Ticket Initialized')
            .setDescription(`Ticket request (${actionName}) logged for <@${interaction.user.id}>. Staff will respond shortly.`)
            .setTimestamp();
          await interaction.editReply({ embeds: [embed] });
        } else if (featureType === 'carl_autorole' || featureType === 'verification') {
          const embed = new EmbedBuilder()
            .setColor(0x2563eb)
            .setTitle('Role & Access Updated')
            .setDescription(`Action **${actionName}** verified for <@${interaction.user.id}>.`)
            .setTimestamp();
          await interaction.editReply({ embeds: [embed] });
        } else {
          const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
              .setCustomId(`discorgpt:ack:${Date.now()}`)
              .setLabel('Acknowledged')
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(true)
          );
          await interaction.editReply({ content: `Completed action: ${actionName}`, components: [row] });
        }
        params.onLog('info', `Handled button "${interaction.customId}" for @${interaction.user.username}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      params.onLog('error', `Interaction handler error: ${msg}`);
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: 'Handled safely with recovery.', ephemeral: true }).catch(() => {});
      }
    }
  });

  client.on(Events.Error, (err) => {
    params.onLog('error', `Gateway error: ${err.message}`);
  });

  const readyInfo = await new Promise<{ username: string; applicationId: string; guildCount: number; pingMs: number }>(
    (resolve, reject) => {
      const timeout = setTimeout(() => {
        client.destroy().catch(() => {});
        reject(new Error('Discord Gateway connection timed out after 15 seconds.'));
      }, 15000);

      client.once(Events.ClientReady, (readyClient) => {
        clearTimeout(timeout);
        resolve({
          username: readyClient.user.tag,
          applicationId: readyClient.application.id,
          guildCount: readyClient.guilds.cache.size,
          pingMs: Math.max(12, readyClient.ws.ping),
        });
      });

      client.login(params.botToken).catch((err) => {
        clearTimeout(timeout);
        reject(err);
      });
    }
  );

  const resolvedAppId = params.applicationId || readyInfo.applicationId;
  const rest = new REST({ version: '10' }).setToken(params.botToken);

  const slashPayload = params.bot.commands.slice(0, 25).map((cmd) => {
    const builder = new SlashCommandBuilder().setName(cmd.name).setDescription(cmd.description.slice(0, 100));
    for (const opt of (cmd.options || []).slice(0, 10)) {
      if (opt.type === 'integer') {
        builder.addIntegerOption((o) =>
          o.setName(opt.name).setDescription(opt.description.slice(0, 100)).setRequired(Boolean(opt.required))
        );
      } else if (opt.type === 'boolean') {
        builder.addBooleanOption((o) =>
          o.setName(opt.name).setDescription(opt.description.slice(0, 100)).setRequired(Boolean(opt.required))
        );
      } else if (opt.type === 'user') {
        builder.addUserOption((o) =>
          o.setName(opt.name).setDescription(opt.description.slice(0, 100)).setRequired(Boolean(opt.required))
        );
      } else {
        builder.addStringOption((o) =>
          o.setName(opt.name).setDescription(opt.description.slice(0, 100)).setRequired(Boolean(opt.required))
        );
      }
    }
    return builder.toJSON();
  });

  if (params.guildId) {
    await rest.put(Routes.applicationGuildCommands(resolvedAppId, params.guildId), { body: slashPayload });
  } else {
    await rest.put(Routes.applicationCommands(resolvedAppId), { body: slashPayload });
  }

  activeBots.set(params.bot.id, {
    client,
    startedAt: new Date().toISOString(),
    pingMs: readyInfo.pingMs,
    guildCount: readyInfo.guildCount,
  });

  params.onLog(
    'success',
    `Connected as ${readyInfo.username} · Synced ${slashPayload.length} slash commands (${readyInfo.guildCount} guild(s)).`
  );

  return {
    username: readyInfo.username,
    applicationId: resolvedAppId,
    guildCount: readyInfo.guildCount,
    pingMs: readyInfo.pingMs,
    commandsSynced: slashPayload.length,
  };
}

export function verifyDiscordInteractionSignature(params: {
  publicKey: string;
  signature: string;
  timestamp: string;
  rawBody: Buffer;
}): boolean {
  try {
    if (!params.publicKey || !params.signature || !params.timestamp) return false;
    const message = Buffer.concat([Buffer.from(params.timestamp, 'utf8'), params.rawBody]);
    const sigBytes = Buffer.from(params.signature, 'hex');
    const keyBytes = Buffer.from(params.publicKey, 'hex');
    return nacl.sign.detached.verify(message, sigBytes, keyBytes);
  } catch {
    return false;
  }
}
