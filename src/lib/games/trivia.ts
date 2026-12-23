import { setTimeout as sleep } from 'node:timers/promises';
import { ActionRowBuilder, ButtonBuilder } from '@discordjs/builders';
import { Collection } from '@discordjs/collection';
import { Time } from '@sapphire/duration';
import { err, ok, Result } from '@sapphire/result';
import { cutText, pickRandom } from '@sapphire/utilities';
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

/** OpenTDB returns nothing if it has fewer questions than requested, so smaller batches are tried next. */
const BatchSizes = [10, 5, 1] as const;

/** Questions fetched in batches and served from memory, so games don't need a request each. */
class QuestionPool {
	private readonly questions: Question[] = [];
	private batchSizeIndex = 0;
	private pending: Promise<Result<readonly Question[], Error>> | null = null;

	public constructor(
		private readonly category: number,
		private readonly difficulty: QuestionDifficulty,
		private readonly type: QuestionType
	) {}

	public async next(): Promise<Result<Question, Error>> {
		const question = this.questions.pop();
		if (question) return ok(question);

		// Games started at the same time share the request, and its questions if there aren't enough for all of them:
		this.pending ??= this.fetchBatch();
		const result = await this.pending;
		return result.map((batch) => this.questions.pop() ?? pickRandom(batch));
	}

	private async fetchBatch(): Promise<Result<readonly Question[], Error>> {
		try {
			while (true) {
				const result = await this.request(BatchSizes[this.batchSizeIndex]);
				if (result.isErr()) return err(result.unwrapErr());

				const { response_code: code, results } = result.unwrap();
				if (code === 0 && results?.length) {
					const batch = results.map((result) => parseQuestion(result));
					this.questions.push(...batch);
					return ok(batch);
				}

				if (code !== 1 || this.batchSizeIndex === BatchSizes.length - 1) {
					return err(new Error(`OpenTDB returned no questions, with code ${code}`));
				}

				++this.batchSizeIndex;
			}
		} finally {
			this.pending = null;
		}
	}

	private async request(amount: number): Promise<Result<OpenTDBResult, Error>> {
		const now = Date.now();
		const delay = Math.max(nextRequestAt - now, 0);
		if (delay > MaximumRequestDelay) return err(new Error('There are too many pending requests to OpenTDB'));

		nextRequestAt = now + delay + RequestInterval;
		await sleep(delay);

		const url = new URL('https://opentdb.com/api.php');
		url.searchParams.append('amount', amount.toString());
		url.searchParams.append('category', this.category.toString());
		url.searchParams.append('difficulty', this.difficulty);
		url.searchParams.append('type', this.type);
		url.searchParams.append('encode', 'url3986');

		// It throws if the answer isn't JSON:
		const result = await Result.fromAsync(() => Json<OpenTDBResult>(safeTimedFetch(url, Time.Second * 5)));
		return result.mapErr((error) => error as Error);
	}
}

const pools = new Collection<string, QuestionPool>();

export async function fetchQuestion(category: number, difficulty: QuestionDifficulty, type: QuestionType) {
	return pools.ensure(`${category}.${difficulty}.${type}`, () => new QuestionPool(category, difficulty, type)).next();
}

function parseQuestion(question: OpenTDBQuestion): Question {
	return {
		category: decodeURIComponent(question.category),
		question: decodeURIComponent(question.question),
		correctAnswer: decodeURIComponent(question.correct_answer),
		incorrectAnswers: question.incorrect_answers.map((answer) => decodeURIComponent(answer))
	};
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
	results?: readonly OpenTDBQuestion[];
}

interface OpenTDBQuestion {
	category: string;
	question: string;
	correct_answer: string;
	incorrect_answers: readonly string[];
}
