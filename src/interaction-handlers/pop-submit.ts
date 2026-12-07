import { EmbedBuilder } from '@discordjs/builders';
import { InteractionHandler } from '@skyra/http-framework';
import { getSupportedLanguageT } from '@skyra/http-framework-i18n';
import { MessageFlags, type ModalSubmitActionRowComponent } from 'discord-api-types/v10';
import { Colors } from '#lib/common/constants';
import { getTag } from '#lib/utilities/discord';
import { popGames } from '#lib/utilities/pop';

export class UserHandler extends InteractionHandler {
	public async run(interaction: InteractionHandler.ModalInteraction, parameters: Parameters) {
		const t = getSupportedLanguageT(interaction);

		const [solution, gameKeyString, timestamp] = parameters;
		const gameKey = BigInt(gameKeyString);

		if (Date.now() > timestamp) {
			const popGame = popGames.get(gameKey);
			if (popGame) {
				clearTimeout(popGame.timer);
				popGames.delete(gameKey);
			}

			const embed = new EmbedBuilder(interaction.message?.embeds[0]);
			embed.setColor(Colors.Red).setTitle(t('commands/pop:titleLost'));

			embed.setDescription(embed.data.description!.replaceAll('||', '').replaceAll('``', ''));
			return interaction.update({ embeds: [embed.toJSON()], components: [] });
		}

		if (!popGames.has(gameKey)) return interaction.reply({ content: t('commands/pop:nonexistentGame'), flags: MessageFlags.Ephemeral });

		const popGame = popGames.get(gameKey)!;
		const { response, timer } = popGame;
		if ((interaction.data.components[0] as ModalSubmitActionRowComponent).components[0].value !== solution)
			return interaction.reply({ content: t('commands/pop:wrongSolution'), flags: MessageFlags.Ephemeral });

		clearTimeout(timer);
		popGames.delete(gameKey);

		const embed = new EmbedBuilder(interaction.message?.embeds[0]);
		const value = getTag(interaction.user);
		embed
			.setColor(Colors.Green)
			.setTitle(t('commands/pop:titleWinner', { value }))
			.setDescription(embed.data.description!.replaceAll('||', '').replaceAll('``', ''));

		await response.update({ embeds: [embed.toJSON()], components: [] });

		return interaction.reply({ content: t('commands/pop:titleWinner', { value }), flags: MessageFlags.Ephemeral });
	}
}

type Parameters = [solution: string, gameKey: bigint, timestamp: number];
