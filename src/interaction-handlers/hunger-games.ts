import { userMention } from '@discordjs/builders';
import { InteractionHandler, type Interactions } from '@skyra/http-framework';
import { getSupportedLanguageT, getSupportedUserLanguageT } from '@skyra/http-framework-i18n';
import { MessageFlags, PermissionFlagsBits } from 'discord-api-types/v10';
import { getGame, HungerGamesGame } from '#lib/games/hunger-games';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';
import { claim } from '#lib/utilities/claims';

const Root = LanguageKeys.Commands.HungerGames;

export class UserHandler extends InteractionHandler {
	public async run(interaction: Interaction, [action, id, value]: Parameters) {
		return action === 'select'
			? this.handleSelect(interaction as Interactions.MessageComponentUserSelect, id, value === '1')
			: this.handleButton(interaction as Interactions.MessageComponentButton, action, id, Number(value));
	}

	private async handleSelect(interaction: Interactions.MessageComponentUserSelect, hostId: string, autoSkip: boolean) {
		if (interaction.user.id !== hostId) return this.replyError(interaction, Root.NotHost);
		if (!claim(interaction.message.id)) return interaction.deferUpdate();

		const tributes = interaction.ids.map((id) => userMention(id));
		const game = new HungerGamesGame(getSupportedLanguageT(interaction), hostId, tributes, autoSkip);
		const response = await interaction.update(game.render());
		game.start(response);
		return response;
	}

	private async handleButton(interaction: Interactions.MessageComponentButton, action: 'proceed' | 'stop', key: string, step: number) {
		const game = getGame(key);
		if (!game) return this.replyError(interaction, Root.NonexistentGame);
		if (interaction.user.id !== game.hostId && !this.isModerator(interaction)) return this.replyError(interaction, Root.NotHost);

		if (action === 'stop') game.stop();
		// If the button is from a previous page, show the current one instead of skipping it:
		else if (step === game.step) game.proceed();

		const response = await interaction.update(game.render());
		game.schedule(response);
		return response;
	}

	private isModerator(interaction: Interaction) {
		return (BigInt(interaction.member?.permissions ?? 0) & PermissionFlagsBits.ManageMessages) !== 0n;
	}

	private replyError(interaction: Interaction, key: typeof Root.NotHost) {
		return interaction.reply({ content: getSupportedUserLanguageT(interaction)(key), flags: MessageFlags.Ephemeral });
	}
}

type Interaction = Interactions.MessageComponentButton | Interactions.MessageComponentUserSelect;

type Parameters = [action: 'proceed' | 'select' | 'stop', id: string, value: string];
