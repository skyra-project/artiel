import type { ConnectFour } from '@skyra/ai';
import { BoardGameHandler } from '#lib/games/board-game';
import { connectFour } from '#lib/games/connect-four';

export class UserHandler extends BoardGameHandler<ConnectFour> {
	protected override readonly boardGame = connectFour;
}
