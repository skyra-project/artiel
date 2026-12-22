import { Command, RegisterCommand, type TransformedArguments } from '@skyra/http-framework';
import { applyLocalizedBuilder } from '@skyra/http-framework-i18n';
import { ApplicationIntegrationType, InteractionContextType } from 'discord-api-types/v10';
import { startAgainstArtiel, startChallenge } from '#lib/games/board-game';
import { ticTacToe } from '#lib/games/tic-tac-toe';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';

const Root = LanguageKeys.Commands.TicTacToe;

@RegisterCommand((builder) =>
	applyLocalizedBuilder(builder, Root.RootName, Root.RootDescription)
		.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
		.setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
		.addUserOption((builder) => applyLocalizedBuilder(builder, Root.OptionsUser))
)
export class UserCommand extends Command {
	public override async chatInputRun(interaction: Command.ChatInputInteraction, options: Options) {
		const opponent = options.user?.user;
		return !opponent || opponent.id === interaction.applicationId
			? startAgainstArtiel(interaction, ticTacToe)
			: startChallenge(interaction, ticTacToe.name, opponent, Root.Challenge);
	}
}

interface Options {
	user?: TransformedArguments.User;
}
