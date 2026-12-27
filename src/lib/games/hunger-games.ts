import { ActionRowBuilder, ButtonBuilder, escapeMarkdown } from '@discordjs/builders';
import { Collection } from '@discordjs/collection';
import { Time } from '@sapphire/duration';
import { DiscordSnowflake } from '@sapphire/snowflake';
import { chunk, cutText, pickRandom } from '@sapphire/utilities';
import type { MessageResponseOptions, PartialMessage } from '@skyra/http-framework';
import type { TFunction } from '@skyra/http-framework-i18n';
import { ButtonStyle } from 'discord-api-types/v10';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';
import { shuffle } from '#lib/utilities/array';
import { logEditError } from '#lib/utilities/discord';

const Root = LanguageKeys.Commands.HungerGames;

export const MinimumTributes = 4;
export const MaximumTributes = 48;

/** The time after which a game is stopped if nobody proceeds. */
const IdleTimeout = Time.Minute * 10;

/** Messages can only be edited for 15 minutes after an interaction, this leaves some margin. */
const EditTimeout = Time.Minute * 14;

/** The time given to read each character when the game proceeds automatically. */
const ReadingTime = Time.Second / 20;

const games = new Collection<string, HungerGamesGame>();

export function getGame(key: string) {
	return games.get(key);
}

export function parseTributes(input: string) {
	return input
		.split(',')
		.map((name) => escapeMarkdown(cutText(name.trim(), 32)).replaceAll('[', '\\['))
		.filter((name) => name.length > 0);
}

export class HungerGamesGame {
	public readonly key = DiscordSnowflake.generate().toString();
	/** The amount of pages shown so far, stored in the buttons to ignore those from previous pages. */
	public step = 0;
	private readonly tributes: Set<string>;
	private readonly pages: string[] = [];
	private content = '';
	private bloodbath = true;
	private sun = true;
	private turn = 0;
	private ended = false;
	private timer?: NodeJS.Timeout;

	public constructor(
		private readonly t: TFunction,
		public readonly hostId: string,
		tributes: readonly string[],
		private readonly autoSkip: boolean
	) {
		this.tributes = new Set(shuffle(tributes));
		this.proceed();
	}

	/** Makes the buttons work, called once the first page has been sent. */
	public start(response: PartialMessage) {
		games.set(this.key, this);
		this.schedule(response);
	}

	/** Advances to the next page, playing the next round if there are none left. */
	public proceed() {
		if (this.pages.length === 0) {
			if (this.tributes.size === 1) {
				this.end(this.t(Root.Winner, { winner: [...this.tributes][0] }));
				return;
			}

			this.playRound();
		}

		this.content = this.pages.shift()!;
		++this.step;
	}

	public stop() {
		this.end(this.t(Root.Stopped));
	}

	public render(): MessageResponseOptions {
		const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
			new ButtonBuilder()
				.setCustomId(`hunger-games.proceed.${this.key}.${this.step}`)
				.setLabel(this.t(Root.Proceed))
				.setStyle(ButtonStyle.Primary),
			new ButtonBuilder().setCustomId(`hunger-games.stop.${this.key}.${this.step}`).setLabel(this.t(Root.Stop)).setStyle(ButtonStyle.Danger)
		);
		return { content: this.content, components: this.ended ? [] : [buttons.toJSON()], allowed_mentions: { parse: [] } };
	}

	/**
	 * Schedules the next page if the game proceeds automatically, or the end of the game otherwise.
	 * @param response The last response to an interaction, used to edit the message.
	 * @param editableUntil The timestamp until which {@link response} can be edited. Once it's reached, the game waits for
	 * somebody to press a button, which provides a new response.
	 */
	public schedule(response: PartialMessage, editableUntil = Date.now() + EditTimeout) {
		clearTimeout(this.timer);
		if (this.ended) return;

		const delay = this.content.length * ReadingTime;
		this.timer =
			this.autoSkip && Date.now() + delay < editableUntil
				? setTimeout(() => this.skip(response, editableUntil), delay)
				: setTimeout(() => this.expire(response, editableUntil), IdleTimeout);
	}

	private async skip(response: PartialMessage, editableUntil: number) {
		const { timer } = this;
		this.proceed();

		const result = await response.update(this.render());
		logEditError('HUNGER GAMES', result);

		// Somebody pressed a button while the message was being edited, which has already scheduled the next page:
		if (timer !== this.timer) return;

		// If the message can't be edited, the game waits for somebody to press a button:
		this.schedule(response, result.isOk() ? editableUntil : 0);
	}

	private async expire(response: PartialMessage, editableUntil: number) {
		this.end(this.t(Root.Expired));
		if (Date.now() < editableUntil) logEditError('HUNGER GAMES', await response.update(this.render()));
	}

	private end(content: string) {
		this.ended = true;
		clearTimeout(this.timer);
		games.delete(this.key);
		this.content = content;
	}

	private playRound() {
		// Each turn has a day and a night, and starts with the day:
		if (!this.bloodbath && this.sun) ++this.turn;

		const [events, header] = this.bloodbath
			? [this.t(Root.EventsBloodbath), this.t(Root.HeaderBloodbath)]
			: this.sun
				? [this.t(Root.EventsDay), this.t(Root.HeaderDay, { turn: this.turn })]
				: [this.t(Root.EventsNight), this.t(Root.HeaderNight, { turn: this.turn })];

		const { results, deaths } = this.makeResults(events.map((event) => parseEvent(event)));
		for (const lines of chunk(results, 5)) {
			this.pages.push(cutText(`__**${header}:**__\n\n${makeList(lines)}`, 2000));
		}

		if (deaths.length > 0) {
			this.pages.push(`${this.t(Root.Deaths, { count: deaths.length })}\n\n${makeList(deaths)}`);
		}

		if (this.bloodbath) this.bloodbath = false;
		else this.sun = !this.sun;
	}

	private makeResults(events: readonly HungerGamesEvent[]) {
		const results: string[] = [];
		const deaths: string[] = [];
		let maximumDeaths = this.getMaximumDeaths();

		let pending = shuffle([...this.tributes]);
		while (pending.length > 0) {
			const event = pickEvent(events, pending.length, maximumDeaths);
			const tributes = pending.slice(0, event.tributes);
			pending = pending.slice(event.tributes);

			for (const index of event.deaths) {
				this.tributes.delete(tributes[index]);
				deaths.push(tributes[index]);
				--maximumDeaths;
			}

			results.push(event.text.replaceAll(EventTributeRegExp, (_, position) => tributes[Number(position) - 1]));
		}

		return { results, deaths };
	}

	/** Gets the deaths allowed in a round, which decrease with the tributes left to keep the game interesting. */
	private getMaximumDeaths() {
		const { size } = this.tributes;
		// A bloodbath kills 50% more tributes, e.g. for 36 tributes, 9 instead of 6:
		if (size >= 16) return Math.ceil(Math.sqrt(size) * (this.bloodbath ? 1.5 : 1));
		if (size > 7) return this.bloodbath ? Math.ceil(Math.min(size - 3, Math.sqrt(size) * 2)) : 4;
		return size === 4 ? 2 : 1;
	}
}

function pickEvent(events: readonly HungerGamesEvent[], maximumTributes: number, maximumDeaths: number) {
	return pickRandom(events.filter((event) => event.tributes <= maximumTributes && event.deaths.length <= maximumDeaths));
}

function makeList(lines: readonly string[]) {
	return lines.map((line) => `- ${line}`).join('\n');
}

/** Matches the tributes of an event, e.g. `{1}`, or `{2T}` if the tribute dies. */
const EventTributeRegExp = /{(\d)(T?)}/g;

function parseEvent(text: string): HungerGamesEvent {
	const matches = [...text.matchAll(EventTributeRegExp)];
	return {
		text,
		tributes: Math.max(...matches.map(([, position]) => Number(position))),
		deaths: [...new Set(matches.filter(([, , dies]) => dies).map(([, position]) => Number(position) - 1))]
	};
}

interface HungerGamesEvent {
	text: string;
	/** The amount of tributes in the event. */
	tributes: number;
	/** The indexes of the tributes who die. */
	deaths: readonly number[];
}
