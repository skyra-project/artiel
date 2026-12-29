import { escapeMarkdown, userMention } from '@discordjs/builders';
import { InteractionHandler } from '@skyra/http-framework';
import { getSupportedLanguageT, getSupportedUserLanguageT } from '@skyra/http-framework-i18n';
import { MessageFlags } from 'discord-api-types/v10';
import { renderAnswers, triviaGames } from '#lib/games/trivia';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';

const Root = LanguageKeys.Commands.Trivia;

export class UserHandler extends InteractionHandler {
	public async run(interaction: InteractionHandler.ButtonInteraction, [key, index]: Parameters) {
		const game = triviaGames.get(key);
		if (!game) return this.replyEphemeral(interaction, getSupportedUserLanguageT(interaction)(Root.NonexistentGame));

		if (game.participants.has(interaction.user.id)) {
			return this.replyEphemeral(interaction, getSupportedUserLanguageT(interaction)(Root.AlreadyAnswered));
		}

		game.participants.add(interaction.user.id);
		const answer = escapeMarkdown(game.answers[Number(index)]);
		if (Number(index) !== game.correct) {
			return this.replyEphemeral(interaction, getSupportedUserLanguageT(interaction)(Root.Incorrect, { answer }));
		}

		clearTimeout(game.timer);
		triviaGames.delete(key);

		const t = getSupportedLanguageT(interaction);
		return interaction.update({
			content: t(Root.Winner, { user: userMention(interaction.user.id), answer }),
			components: renderAnswers(key, game, true),
			allowed_mentions: { parse: [] }
		});
	}

	private replyEphemeral(interaction: InteractionHandler.ButtonInteraction, content: string) {
		return interaction.reply({ content, flags: MessageFlags.Ephemeral });
	}
}

type Parameters = [key: string, index: string];
