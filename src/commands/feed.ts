import { ActionRowBuilder, bold, ButtonBuilder, EmbedBuilder, userMention } from '@discordjs/builders';
import { Time } from '@sapphire/duration';
import { Command, RegisterCommand, type MessageResponseOptions, type TransformedArguments } from '@skyra/http-framework';
import { applyLocalizedBuilder, createSelectMenuChoiceName, getSupportedLanguageT, getSupportedUserLanguageT } from '@skyra/http-framework-i18n';
import { isAbortError, Json, safeTimedFetch, type FetchError } from '@skyra/safe-fetch';
import { ApplicationIntegrationType, ButtonStyle, InteractionContextType, MessageFlags } from 'discord-api-types/v10';
import { BrandingColors } from '#lib/common/constants';
import { randomEnum } from '#lib/utilities/utils';

const FallbackImageUrl = 'https://foodish-api.com/images/burger/burger82.jpg';

@RegisterCommand((builder) =>
	applyLocalizedBuilder(builder, 'commands/feed:name', 'commands/feed:description')
		.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
		.setContexts(InteractionContextType.Guild, InteractionContextType.PrivateChannel)
		.addUserOption((option) => applyLocalizedBuilder(option, 'commands/feed:optionsTarget').setRequired(true))
		.addStringOption((option) =>
			applyLocalizedBuilder(option, 'commands/feed:optionsType').addChoices(
				createSelectMenuChoiceName('commands/feed:pizza', { value: FeedType.Pizza }),
				createSelectMenuChoiceName('commands/feed:burger', { value: FeedType.Burger }),
				createSelectMenuChoiceName('commands/feed:rice', { value: FeedType.Rice }),
				createSelectMenuChoiceName('commands/feed:dessert', { value: FeedType.Dessert }),
				createSelectMenuChoiceName('commands/feed:dosa', { value: FeedType.Dosa }),
				createSelectMenuChoiceName('commands/feed:pasta', { value: FeedType.Pasta }),
				createSelectMenuChoiceName('commands/feed:samosa', { value: FeedType.Samosa }),
				createSelectMenuChoiceName('commands/feed:biryani', { value: FeedType.Biryani })
			)
		)
)
export class UserCommand extends Command {
	public override async chatInputRun(interaction: Command.ChatInputInteraction, options: Options) {
		const type = options.type ?? randomEnum(FeedType);

		const url = new URL(type, 'https://foodish-api.com/api/images/');
		url.searchParams.append('accept', 'application/json');

		const result = await Json<FeedResultOk>(safeTimedFetch(url, Time.Second * 2));
		const data = result.match({
			ok: (value) => this.handleOk(interaction, value, { type, user: options.user }),
			err: (error) => this.handleError(interaction, error)
		});

		return interaction.reply(data);
	}

	private handleOk(interaction: Command.ChatInputInteraction, value: FeedResultOk, options: Required<Options>): MessageResponseOptions {
		const t = getSupportedLanguageT(interaction);

		const content = t('commands/feed:content', {
			type: bold(t(`commands/feed:${options.type}`)),
			target: userMention(options.user.id)
		});

		const embed = new EmbedBuilder().setImage(value.image).setColor(BrandingColors.Primary);
		const button = new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(t('commands/feed:buttonSource')).setURL(value.image);
		return {
			embeds: [embed.toJSON()],
			components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button).toJSON()],
			content,
			allowed_mentions: { users: [options.user.id], roles: [], parse: [] }
		};
	}

	private handleError(interaction: Command.ChatInputInteraction, error: FetchError): MessageResponseOptions {
		if (!isAbortError(error)) this.container.logger.error(error);

		const embed = new EmbedBuilder()
			.setDescription(getSupportedUserLanguageT(interaction)('commands/feed:error'))
			.setImage(FallbackImageUrl)
			.setColor(BrandingColors.Secondary);
		return { embeds: [embed.toJSON()], flags: MessageFlags.Ephemeral };
	}
}

interface Options {
	user: TransformedArguments.User;
	type?: FeedType;
}

interface FeedResultOk {
	image: string;
}

enum FeedType {
	Pizza = 'pizza',
	Burger = 'burger',
	Rice = 'rice',
	Dessert = 'dessert',
	Dosa = 'dosa',
	Pasta = 'pasta',
	Samosa = 'samosa',
	Biryani = 'biryani'
}
