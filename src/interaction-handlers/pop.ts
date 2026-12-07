import { ActionRowBuilder, ModalBuilder, TextInputBuilder } from '@discordjs/builders';
import { InteractionHandler } from '@skyra/http-framework';
import { getSupportedLanguageT } from '@skyra/http-framework-i18n';
import { TextInputStyle } from 'discord-api-types/v10';

export class UserHandler extends InteractionHandler {
	public async run(interaction: InteractionHandler.ButtonInteraction) {
		const t = getSupportedLanguageT(interaction);

		return interaction.showModal(
			new ModalBuilder()
				.setTitle(t('commands/pop:modalTitle'))
				.setCustomId(interaction.data.custom_id)
				.setComponents([
					new ActionRowBuilder<TextInputBuilder>().addComponents(
						new TextInputBuilder()
							.setCustomId('solution')
							.setPlaceholder(t('commands/pop:modalInputPlaceholder'))
							.setStyle(TextInputStyle.Short)
							.setLabel(t('commands/pop:buttonsInputSolution'))
							.setMinLength(3)
							.setMaxLength(5)
							.setRequired(true)
					)
				])
				.toJSON()
		);
	}
}
