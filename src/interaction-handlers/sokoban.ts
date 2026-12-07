import { ActionRowBuilder, ButtonBuilder } from '@discordjs/builders';
import { InteractionHandler } from '@skyra/http-framework';
import { getSupportedUserLanguageT } from '@skyra/http-framework-i18n';
import { ButtonStyle, MessageFlags, type APIActionRowComponent, type APIButtonComponentWithCustomId } from 'discord-api-types/v10';
import {
	buildGameControls,
	buildSokobanGameFromResolvableLevel,
	buildSokobanGameFromVisualLevel,
	Direction,
	encodeResolvableLevel
} from '#lib/utilities/sokoban';

export class UserHandler extends InteractionHandler {
	public async run(interaction: InteractionHandler.ButtonInteraction, [directionOrRetry, startTimestampOrEncodedLevel, moves]: Parameters) {
		const t = getSupportedUserLanguageT(interaction);
		// if the restart button is pressed, reset the current level
		if (directionOrRetry === 'retry') {
			const encodedLevel = startTimestampOrEncodedLevel!.replaceAll('-', '.');
			const level = buildSokobanGameFromResolvableLevel(encodedLevel, t).unwrap();

			return interaction.update({
				content: level.toString(),
				components: buildGameControls(encodeResolvableLevel(level.components), level.checkPossibleMoves()),
				flags: MessageFlags.Ephemeral
			});
		}

		const startTimestamp = Number(startTimestampOrEncodedLevel);

		// parse components from the emojis in the interaction's message
		const gameBoardResult = buildSokobanGameFromVisualLevel(interaction.message.content);
		if (gameBoardResult.isErr()) {
			return interaction.update({
				content: t('commands/sokoban:invalidComponent', { value: gameBoardResult.unwrapErr() }),
				components: [],
				flags: MessageFlags.Ephemeral
			});
		}
		const level = gameBoardResult.unwrap();

		// execute the user's move
		const pushedBoxOption = level.executeMove(directionOrRetry);
		const updatedLevel = level.toString();

		// check win condition, if met, send victory message
		if (level.checkWinCondition()) {
			return interaction.update({
				// We use `round(ms / 1000 * 100) / 100` to convert ms to seconds and round to 2 digits, which can be simplified to `round(ms / 10) / 100`.
				content: `${t('commands/sokoban:victory', { seconds: Math.round((Date.now() - startTimestamp) / 10) / 100, moves: moves ?? 0 })}\n${updatedLevel}`,
				components: [],
				flags: MessageFlags.Ephemeral
			});
		}

		const encodedLevelFromLevelComponent = (interaction.message.components?.[0] as APIActionRowComponent<APIButtonComponentWithCustomId>)
			.components[0].custom_id;

		// check lose condition, if met, send defeat message
		if (pushedBoxOption.isSomeAnd((box) => level.checkLoseCondition(box))) {
			const retryButton = new ButtonBuilder()
				.setCustomId(`sokoban.retry.${encodedLevelFromLevelComponent.replaceAll('.', '-')}`)
				.setLabel(t('commands/sokoban:retry'))
				.setStyle(ButtonStyle.Danger);
			const components = [new ActionRowBuilder<ButtonBuilder>().addComponents(retryButton).toJSON()];
			return interaction.update({ content: `${t('commands/sokoban:defeat')}\n${updatedLevel}`, components, flags: MessageFlags.Ephemeral });
		}

		// update message
		return interaction.update({
			content: updatedLevel,
			components: buildGameControls(
				encodedLevelFromLevelComponent,
				level.checkPossibleMoves(),
				startTimestamp === 0 ? Date.now() : startTimestamp,
				(moves ? Number(moves) : 0) + 1
			),
			flags: MessageFlags.Ephemeral
		});
	}
}

type Parameters = [directionOrRetry: Direction | 'retry', startTimestampOrEncodedLevel?: string, moves?: number];
