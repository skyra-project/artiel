import { EmbedBuilder, escapeMarkdown } from '@discordjs/builders';
import { Time } from '@sapphire/duration';
import { DiscordSnowflake } from '@sapphire/snowflake';
import { Command, RegisterCommand } from '@skyra/http-framework';
import { applyLocalizedBuilder, createSelectMenuChoiceName, getSupportedLanguageT, type TFunction } from '@skyra/http-framework-i18n';
import { ApplicationIntegrationType, InteractionContextType } from 'discord-api-types/v10';
import { Colors } from '#lib/common/constants';
import {
	fetchQuestion,
	renderAnswers,
	triviaGames,
	type Question,
	type QuestionDifficulty,
	type QuestionType,
	type TriviaGame
} from '#lib/games/trivia';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';
import { shuffle } from '#lib/utilities/array';
import { logEditError } from '#lib/utilities/discord';

const Root = LanguageKeys.Commands.Trivia;

const GeneralKnowledge = 9;

@RegisterCommand((builder) =>
	applyLocalizedBuilder(builder, Root.RootName, Root.RootDescription)
		.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
		.setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
		.addIntegerOption((builder) =>
			applyLocalizedBuilder(builder, Root.OptionsCategory).addChoices(
				// OpenTDB's categories have consecutive IDs:
				Root.Categories.map((key, index) => createSelectMenuChoiceName(key, { value: GeneralKnowledge + index }))
			)
		)
		.addStringOption((builder) =>
			applyLocalizedBuilder(builder, Root.OptionsDifficulty).addChoices(
				createSelectMenuChoiceName(Root.Difficulties.easy, { value: 'easy' }),
				createSelectMenuChoiceName(Root.Difficulties.medium, { value: 'medium' }),
				createSelectMenuChoiceName(Root.Difficulties.hard, { value: 'hard' })
			)
		)
		.addStringOption((builder) =>
			applyLocalizedBuilder(builder, Root.OptionsType).addChoices(
				createSelectMenuChoiceName(Root.TypeMultiple, { value: 'multiple' }),
				createSelectMenuChoiceName(Root.TypeBoolean, { value: 'boolean' })
			)
		)
		.addIntegerOption((builder) => applyLocalizedBuilder(builder, Root.OptionsDuration).setMinValue(5).setMaxValue(60))
)
export class UserCommand extends Command {
	public override async chatInputRun(interaction: Command.ChatInputInteraction, options: Options) {
		const t = getSupportedLanguageT(interaction);
		const difficulty = options.difficulty ?? 'easy';
		const type = options.type ?? 'multiple';

		const response = await interaction.defer();
		const result = await fetchQuestion(options.category ?? GeneralKnowledge, difficulty, type);
		if (result.isErr()) {
			this.container.logger.error('[TRIVIA]', result.unwrapErr());
			return response.update({ content: t(Root.FetchError) });
		}

		const key = DiscordSnowflake.generate().toString();
		const game = this.createGame(t, result.unwrap(), difficulty, type);
		// Somebody can answer before the update resolves, so the game must exist before the question is shown:
		triviaGames.set(key, game);
		const update = await response.update({ embeds: [game.embed], components: renderAnswers(key, game) });
		if (update.isErr()) {
			triviaGames.delete(key);
			logEditError('TRIVIA', update);
			return update;
		}

		if (!triviaGames.has(key)) return update;
		game.timer = setTimeout(
			async () => {
				triviaGames.delete(key);
				const update = await response.update({
					content: t(Root.NoAnswer, { answer: escapeMarkdown(game.answers[game.correct]) }),
					components: renderAnswers(key, game, true)
				});
				logEditError('TRIVIA', update);
			},
			(options.duration ?? 30) * Time.Second
		);

		return update;
	}

	private createGame(t: TFunction, question: Question, difficulty: QuestionDifficulty, type: QuestionType): TriviaGame {
		const embed = new EmbedBuilder()
			.setColor(Colors.Orange)
			.setAuthor({ name: t(Root.Title) })
			.setTitle(question.category)
			.setThumbnail('https://i.imgur.com/zPtu5aP.png')
			.setDescription(`${t(Root.Difficulty, { value: t(Root.Difficulties[difficulty]) })}\n\n${escapeMarkdown(question.question)}`)
			.toJSON();

		const participants = new Set<string>();
		if (type === 'boolean') {
			return { embed, participants, answers: [t(Root.True), t(Root.False)], correct: question.correctAnswer === 'True' ? 0 : 1 };
		}

		const answers = shuffle([question.correctAnswer, ...question.incorrectAnswers]);
		return { embed, participants, answers, correct: answers.indexOf(question.correctAnswer) };
	}
}

interface Options {
	category?: number;
	difficulty?: QuestionDifficulty;
	type?: QuestionType;
	duration?: number;
}
