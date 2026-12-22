import { setTimeout as sleep } from 'node:timers/promises';
import { ActionRowBuilder, ButtonBuilder } from '@discordjs/builders';
import { Collection } from '@discordjs/collection';
import { Time } from '@sapphire/duration';
import { err, ok, type Result } from '@sapphire/result';
import { cutText } from '@sapphire/utilities';
import { Json, safeTimedFetch } from '@skyra/safe-fetch';
import { ButtonStyle, type APIEmbed } from 'discord-api-types/v10';

export const triviaGames = new Collection<string, TriviaGame>();

export interface TriviaGame {
	embed: APIEmbed;
	answers: readonly string[];
	/** The index of the correct answer in {@link answers}. */
	correct: number;
	/** The IDs of the users who have already answered. */
	participants: Set<string>;
	timer?: NodeJS.Timeout;
}

export function renderAnswers(key: string, game: TriviaGame, finished = false) {
	const buttons = game.answers.map((answer, index) =>
		new ButtonBuilder()
			.setCustomId(`trivia.${key}.${index}`)
			.setLabel(cutText(answer, 80))
			.setStyle(finished && index === game.correct ? ButtonStyle.Success : ButtonStyle.Secondary)
			.setDisabled(finished)
	);
	return [new ActionRowBuilder<ButtonBuilder>().addComponents(buttons).toJSON()];
}

/** OpenTDB only allows a request every 5 seconds. */
const RequestInterval = Time.Second * 5.5;
const MaximumRequestDelay = Time.Second * 20;
let nextRequestAt = 0;

export async function fetchQuestion(category: number, difficulty: QuestionDifficulty, type: QuestionType): Promise<Result<Question, Error>> {
	const now = Date.now();
	const delay = Math.max(nextRequestAt - now, 0);
	if (delay > MaximumRequestDelay) return err(new Error('There are too many pending requests to OpenTDB'));

	nextRequestAt = now + delay + RequestInterval;
	await sleep(delay);

	const url = new URL('https://opentdb.com/api.php');
	url.searchParams.append('amount', '1');
	url.searchParams.append('category', category.toString());
	url.searchParams.append('difficulty', difficulty);
	url.searchParams.append('type', type);
	url.searchParams.append('encode', 'url3986');

	const result = await Json<OpenTDBResult>(safeTimedFetch(url, Time.Second * 5));
	return result.andThen(({ response_code: code, results }) => {
		if (code !== 0 || !results?.length) return err(new Error(`OpenTDB returned no questions, with code ${code}`));

		const [question] = results;
		return ok({
			category: decodeURIComponent(question.category),
			question: decodeURIComponent(question.question),
			correctAnswer: decodeURIComponent(question.correct_answer),
			incorrectAnswers: question.incorrect_answers.map((answer) => decodeURIComponent(answer))
		});
	});
}

export type QuestionDifficulty = 'easy' | 'hard' | 'medium';
export type QuestionType = 'boolean' | 'multiple';

export interface Question {
	category: string;
	question: string;
	correctAnswer: string;
	incorrectAnswers: readonly string[];
}

interface OpenTDBResult {
	response_code: number;
	results?: readonly {
		category: string;
		question: string;
		correct_answer: string;
		incorrect_answers: readonly string[];
	}[];
}
