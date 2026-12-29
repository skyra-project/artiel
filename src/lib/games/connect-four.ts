import { ActionRowBuilder, ButtonBuilder } from '@discordjs/builders';
import { ConnectFour } from '@skyra/ai';
import { ButtonStyle } from 'discord-api-types/v10';
import { makeLines, type BoardGame } from '#lib/games/board-game';
import { arrayWith } from '#lib/utilities/array';

const Columns = 7;
const Rows = 6;
const EncodedRowLength = 3;

const Header = '1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣';
const Cells = ['⚫', '🔵', '🔴'] as const;
const WinnerCells = ['⚫', '🟦', '🟥'] as const;

export const connectFour: BoardGame<ConnectFour> = {
	name: 'connect-four',
	icons: [Cells[1], Cells[2]],
	lines: makeLines(Columns, Rows, 4),
	create: (board) => new ConnectFour(board ? decodeBoard(board) : null),
	render: (game, winningCells, makeCustomId) => {
		const { board, status } = game;
		const rows = arrayWith(Rows, (y) =>
			arrayWith(Columns, (x) => {
				const cell = x + y * Columns;
				return (winningCells.has(cell) ? WinnerCells : Cells)[board[cell]];
			}).join('')
		);
		const content = [Header, ...rows].join('\n');
		if (status !== 'continue') return { content, components: [] };

		const encoded = encodeBoard(board);
		const buttons = arrayWith(Columns, (column) =>
			new ButtonBuilder()
				.setCustomId(makeCustomId(encoded, column))
				.setLabel(String(column + 1))
				.setStyle(ButtonStyle.Secondary)
				.setDisabled(!game.available(column))
		);

		// An action row can only hold 5 buttons, so they are split in two:
		return {
			content,
			components: [buttons.slice(0, 4), buttons.slice(4)].map((row) => new ActionRowBuilder<ButtonBuilder>().addComponents(row).toJSON())
		};
	}
};

/**
 * Encodes each row as a base 3 number, formatted in base 36. A custom ID can only have 100 characters, which the 42 cells
 * would exceed together with the players' IDs.
 */
function encodeBoard(board: Uint8Array) {
	return arrayWith(Rows, (y) =>
		Number.parseInt(board.subarray(y * Columns, (y + 1) * Columns).join(''), 3)
			.toString(36)
			.padStart(EncodedRowLength, '0')
	).join('');
}

function decodeBoard(board: string) {
	const rows = arrayWith(Rows, (y) =>
		Number.parseInt(board.slice(y * EncodedRowLength, (y + 1) * EncodedRowLength), 36)
			.toString(3)
			.padStart(Columns, '0')
	);
	return Uint8Array.from(rows.join(''), Number);
}
