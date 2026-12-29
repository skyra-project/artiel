import { Command, RegisterCommand, type TransformedArguments } from '@skyra/http-framework';
import { applyLocalizedBuilder, createSelectMenuChoiceName } from '@skyra/http-framework-i18n';
import { ApplicationIntegrationType, InteractionContextType } from 'discord-api-types/v10';
import { startAgainstArtiel, startChallenge } from '#lib/games/board-game';
import { connectFour } from '#lib/games/connect-four';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';

const Root = LanguageKeys.Commands.ConnectFour;

/** The amount of moves Artiel looks ahead. */
const Depths = { easy: 3, medium: 5, hard: 7 } as const;

@RegisterCommand((builder) =>
	applyLocalizedBuilder(builder, Root.RootName, Root.RootDescription)
		.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
		.setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
		.addUserOption((builder) => applyLocalizedBuilder(builder, Root.OptionsUser))
		.addStringOption((builder) =>
			applyLocalizedBuilder(builder, Root.OptionsDifficulty).addChoices(
				createSelectMenuChoiceName(Root.DifficultyEasy, { value: 'easy' }),
				createSelectMenuChoiceName(Root.DifficultyMedium, { value: 'medium' }),
				createSelectMenuChoiceName(Root.DifficultyHard, { value: 'hard' })
			)
		)
)
export class UserCommand extends Command {
	public override async chatInputRun(interaction: Command.ChatInputInteraction, options: Options) {
		const opponent = options.user?.user;
		return !opponent || opponent.id === interaction.applicationId
			? startAgainstArtiel(interaction, connectFour, Depths[options.difficulty ?? 'medium'])
			: startChallenge(interaction, connectFour.name, opponent, Root.Challenge);
	}
}

interface Options {
	user?: TransformedArguments.User;
	difficulty?: keyof typeof Depths;
}
