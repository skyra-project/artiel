import { ActionRowBuilder, UserSelectMenuBuilder } from '@discordjs/builders';
import { Command, RegisterCommand } from '@skyra/http-framework';
import { applyLocalizedBuilder, getSupportedLanguageT, getSupportedUserLanguageT } from '@skyra/http-framework-i18n';
import { ApplicationIntegrationType, InteractionContextType, MessageFlags } from 'discord-api-types/v10';
import { HungerGamesGame, MaximumTributes, MinimumTributes, parseTributes } from '#lib/games/hunger-games';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';

const Root = LanguageKeys.Commands.HungerGames;

@RegisterCommand((builder) =>
	applyLocalizedBuilder(builder, Root.RootName, Root.RootDescription)
		.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
		.setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
		.addStringOption((builder) => applyLocalizedBuilder(builder, Root.OptionsTributes))
		.addBooleanOption((builder) => applyLocalizedBuilder(builder, Root.OptionsAutoSkip))
)
export class UserCommand extends Command {
	public override async chatInputRun(interaction: Command.ChatInputInteraction, options: Options) {
		const autoSkip = options['auto-skip'] ?? false;
		if (!options.tributes) return this.showSelectMenu(interaction, autoSkip);

		const tributes = parseTributes(options.tributes);
		if (new Set(tributes).size !== tributes.length) return this.replyError(interaction, Root.RepeatedTribute);
		if (tributes.length < MinimumTributes || tributes.length > MaximumTributes) return this.replyError(interaction, Root.InvalidAmount);

		const game = new HungerGamesGame(getSupportedLanguageT(interaction), interaction.user.id, tributes, autoSkip);
		const response = await interaction.reply(game.render());
		game.schedule(response);
		return response;
	}

	private showSelectMenu(interaction: Command.ChatInputInteraction, autoSkip: boolean) {
		const t = getSupportedLanguageT(interaction);
		const menu = new UserSelectMenuBuilder()
			.setCustomId(`hunger-games.select.${interaction.user.id}.${autoSkip ? 1 : 0}`)
			.setPlaceholder(t(Root.SelectPlaceholder))
			.setMinValues(MinimumTributes)
			// Select menus allow up to 25 values:
			.setMaxValues(25);
		return interaction.reply({
			content: t(Root.SelectTributes),
			components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(menu).toJSON()]
		});
	}

	private replyError(interaction: Command.ChatInputInteraction, key: typeof Root.InvalidAmount | typeof Root.RepeatedTribute) {
		const content = getSupportedUserLanguageT(interaction)(key, { minimum: MinimumTributes, maximum: MaximumTributes });
		return interaction.reply({ content, flags: MessageFlags.Ephemeral });
	}
}

interface Options {
	tributes?: string;
	'auto-skip'?: boolean;
}
