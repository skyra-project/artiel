import type { TicTacToe } from '@skyra/ai';
import { BoardGameHandler } from '#lib/games/board-game';
import { ticTacToe } from '#lib/games/tic-tac-toe';

export class UserHandler extends BoardGameHandler<TicTacToe> {
	protected override readonly boardGame = ticTacToe;
}
