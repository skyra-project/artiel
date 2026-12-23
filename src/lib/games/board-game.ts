import { ActionRowBuilder, ButtonBuilder, userMention } from '@discordjs/builders';
import type { ConnectFour, TicTacToe } from '@skyra/ai';
import { InteractionHandler, type Interactions, type MessageResponseOptions } from '@skyra/http-framework';
import { getSupportedLanguageT, getSupportedUserLanguageT, type TFunction, type TypedFT } from '@skyra/http-framework-i18n';
import { ButtonStyle, MessageFlags, type APIUser } from 'discord-api-types/v10';
import { LanguageKeys } from '#lib/i18n/LanguageKeys';
import { claim } from '#lib/utilities/claims';
import { random } from '#lib/utilities/utils';

const Root = LanguageKeys.Commands.Games;

/**
 * The IDs of the players, in the order of the pieces they place: the first one places `1` and the second one `2`. The
 * first player always starts, unless the second one is Artiel.
 */
export type Players = readonly [first: string, second: string];

/**
 * A board game played with buttons. The whole state is stored in the buttons' custom IDs, so matches need no storage and
 * don't expire.
 */
export interface BoardGame<Game extends ConnectFour | TicTacToe> {
	readonly name: string;
	readonly icons: readonly [first: string, second: string];
	readonly lines: Lines;
	/** Creates a game from the board encoded by {@link render}. */
	create(this: void, board?: string): Game;
	/** Renders the board, `winningCells` is empty unless the game ended in a win. */
	render(
		this: void,
		game: Game,
		winningCells: ReadonlySet<number>,
		makeCustomId: MakeCustomId
	): Pick<MessageResponseOptions, 'components' | 'content'>;
}

export type MakeCustomId = (board: string, move: number) => string;

export async function startAgainstArtiel<Game extends ConnectFour | TicTacToe>(
	interaction: Interactions.ChatInputCommand,
	boardGame: BoardGame<Game>,
	depth?: number
) {
	const game = boardGame.create();
	if (random(2) === 1) await playArtiel(game, depth);

	const t = getSupportedLanguageT(interaction);
	return interaction.reply(renderGame(t, boardGame, game, [interaction.user.id, interaction.applicationId], interaction.applicationId, depth));
}

export async function startChallenge(
	interaction: Interactions.ChatInputCommand,
	name: string,
	opponent: APIUser,
	prompt: TypedFT<{ challenger: string; challengee: string }>
) {
	if (opponent.bot || opponent.id === interaction.user.id) {
		const content = getSupportedUserLanguageT(interaction)(opponent.bot ? Root.OpponentBot : Root.OpponentSelf);
		return interaction.reply({ content, flags: MessageFlags.Ephemeral });
	}

	const t = getSupportedLanguageT(interaction);
	const players = `${interaction.user.id}.${opponent.id}`;
	const components = new ActionRowBuilder<ButtonBuilder>().addComponents(
		new ButtonBuilder().setCustomId(`${name}.accept.${players}`).setLabel(t(Root.ChallengeAccept)).setStyle(ButtonStyle.Success),
		new ButtonBuilder().setCustomId(`${name}.decline.${players}`).setLabel(t(Root.ChallengeDecline)).setStyle(ButtonStyle.Danger)
	);
	return interaction.reply({
		content: t(prompt, { challenger: userMention(interaction.user.id), challengee: userMention(opponent.id) }),
		components: [components.toJSON()],
		allowed_mentions: { users: [opponent.id] }
	});
}

export abstract class BoardGameHandler<Game extends ConnectFour | TicTacToe> extends InteractionHandler {
	protected abstract readonly boardGame: BoardGame<Game>;

	public async run(interaction: InteractionHandler.ButtonInteraction, [action, ...parameters]: Parameters) {
		return action === 'move'
			? this.handleMove(interaction, parameters as MoveParameters)
			: this.handleChallenge(interaction, action, parameters as ChallengeParameters);
	}

	private async handleChallenge(
		interaction: InteractionHandler.ButtonInteraction,
		action: 'accept' | 'decline',
		[challenger, challengee]: ChallengeParameters
	) {
		if (interaction.user.id !== challengee) return this.replyError(interaction, Root.NotYourChallenge);
		if (!claim(interaction.message.id)) return interaction.deferUpdate();

		const t = getSupportedLanguageT(interaction);
		if (action === 'decline') {
			return interaction.update({
				content: t(Root.ChallengeDeclined, { user: userMention(challengee) }),
				components: [],
				allowed_mentions: { parse: [] }
			});
		}

		const players: Players = random(2) === 1 ? [challengee, challenger] : [challenger, challengee];
		return interaction.update(renderGame(t, this.boardGame, this.boardGame.create(), players, interaction.applicationId));
	}

	private async handleMove(interaction: InteractionHandler.ButtonInteraction, [first, second, board, move, rawDepth]: MoveParameters) {
		const players: Players = [first, second];
		if (!players.includes(interaction.user.id)) return this.replyError(interaction, Root.NotYourGame);

		const game = this.boardGame.create(board);
		const turn = getTurn(game, players, interaction.applicationId);
		if (interaction.user.id !== players[turn]) return this.replyError(interaction, Root.NotYourTurn);
		// Every button of the same board shares the claim, so only the first one pressed counts:
		if (!claim(`${interaction.message.id}.${board}`)) return interaction.deferUpdate();

		const depth = rawDepth ? Number(rawDepth) : undefined;
		const outcome = game.add(Number(move), turn === 0 ? 'human' : 'machine');
		if (outcome === 'continue' && second === interaction.applicationId) await playArtiel(game, depth);

		const t = getSupportedLanguageT(interaction);
		return interaction.update(renderGame(t, this.boardGame, game, players, interaction.applicationId, depth));
	}

	private replyError(interaction: InteractionHandler.ButtonInteraction, key: typeof Root.NotYourTurn) {
		return interaction.reply({ content: getSupportedUserLanguageT(interaction)(key), flags: MessageFlags.Ephemeral });
	}
}

function renderGame<Game extends ConnectFour | TicTacToe>(
	t: TFunction,
	boardGame: BoardGame<Game>,
	game: Game,
	players: Players,
	applicationId: string,
	depth?: number
): MessageResponseOptions {
	const winningCells = getWinningCells(game.board, boardGame.lines);
	const { content, components } = boardGame.render(
		game,
		winningCells,
		(board, move) => `${boardGame.name}.move.${players.join('.')}.${board}.${move}.${depth ?? ''}`
	);

	return {
		content: [renderStatus(t, boardGame, game, players, applicationId, winningCells), content].filter(Boolean).join('\n'),
		components,
		allowed_mentions: { parse: [] }
	};
}

function renderStatus<Game extends ConnectFour | TicTacToe>(
	t: TFunction,
	boardGame: BoardGame<Game>,
	game: Game,
	players: Players,
	applicationId: string,
	winningCells: ReadonlySet<number>
) {
	const { board, status } = game;
	if (status === 'draw') return t(Root.Draw);
	if (status === 'win') {
		const [cell] = winningCells;
		return t(Root.Winner, { user: userMention(players[board[cell] - 1]) });
	}

	const turn = getTurn(game, players, applicationId);
	return t(Root.Turn, { icon: boardGame.icons[turn], user: userMention(players[turn]) });
}

/** Artiel moves right after the player does, so against them it is always the player's turn. */
function getTurn(game: ConnectFour | TicTacToe, players: Players, applicationId: string) {
	if (players[1] === applicationId) return 0;
	return game.board.filter((cell) => cell !== 0).length % 2 === 0 ? 0 : 1;
}

async function playArtiel(game: ConnectFour | TicTacToe, depth?: number) {
	const move = await game.getBestMoveAsync(depth);
	if (move !== null) game.add(move, 'machine');
}

function getWinningCells(board: Uint8Array, lines: Lines): ReadonlySet<number> {
	return new Set(lines.filter(([first, ...rest]) => board[first] !== 0 && rest.every((cell) => board[cell] === board[first])).flat());
}

/** Gets the cells of every horizontal, vertical, and diagonal line of a given length in a board. */
export function makeLines(width: number, height: number, length: number): Lines {
	const lines: number[][] = [];
	for (let y = 0; y < height; ++y) {
		for (let x = 0; x < width; ++x) {
			for (const [dx, dy] of [
				[1, 0],
				[0, 1],
				[1, 1],
				[-1, 1]
			]) {
				const endX = x + dx * (length - 1);
				const endY = y + dy * (length - 1);
				if (endX < 0 || endX >= width || endY >= height) continue;
				lines.push(Array.from({ length }, (_, i) => x + dx * i + (y + dy * i) * width));
			}
		}
	}

	return lines;
}

type Lines = readonly (readonly number[])[];

type ChallengeParameters = [challenger: string, challengee: string];
type MoveParameters = [first: string, second: string, board: string, move: string, depth: string | null];
type Parameters = ['accept' | 'decline', ...ChallengeParameters] | ['move', ...MoveParameters];
