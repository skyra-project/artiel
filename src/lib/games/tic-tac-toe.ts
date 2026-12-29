import { ActionRowBuilder, ButtonBuilder } from '@discordjs/builders';
import { TicTacToe } from '@skyra/ai';
import { ButtonStyle } from 'discord-api-types/v10';
import { makeLines, type BoardGame } from '#lib/games/board-game';
import { arrayWith } from '#lib/utilities/array';

const Size = 3;

const Cells = [
	{ style: ButtonStyle.Secondary, label: '\u200B' },
	{ style: ButtonStyle.Primary, label: 'X' },
	{ style: ButtonStyle.Danger, label: 'O' }
] as const;

export const ticTacToe: BoardGame<TicTacToe> = {
	name: 'tic-tac-toe',
	icons: ['❌', '⭕'],
	lines: makeLines(Size, Size, Size),
	create: (board) => new TicTacToe(board ? Uint8Array.from(board, Number) : null),
	render: (game, winningCells, makeCustomId) => {
		const { board, status } = game;
		const encoded = board.join('');
		const makeButton = (cell: number) => {
			const { style, label } = Cells[board[cell]];
			return new ButtonBuilder()
				.setCustomId(makeCustomId(encoded, cell))
				.setLabel(label)
				.setStyle(winningCells.has(cell) ? ButtonStyle.Success : style)
				.setDisabled(status !== 'continue' || !game.available(cell));
		};

		return {
			components: arrayWith(Size, (y) =>
				new ActionRowBuilder<ButtonBuilder>().addComponents(arrayWith(Size, (x) => makeButton(x + y * Size))).toJSON()
			)
		};
	}
};
