import { Time } from '@sapphire/duration';

/** Discord doesn't wait longer than 3 seconds for a response, so claims only need to outlive that. */
const ClaimDuration = Time.Second * 10;

const claims = new Set<string>();

/**
 * Claims an action that must only run once, such as a move in a given board. Must be called before awaiting anything.
 * Claims expire by themselves, so the action can be tried again if Discord didn't receive the response.
 * @param key The key that identifies the action.
 * @returns Whether or not the action was free to claim.
 */
export function claim(key: string) {
	if (claims.has(key)) return false;

	claims.add(key);
	setTimeout(() => claims.delete(key), ClaimDuration);
	return true;
}
