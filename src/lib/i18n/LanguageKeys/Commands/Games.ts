import { FT, T } from '@skyra/http-framework-i18n';

// Challenges
export const OpponentBot = T('commands/games:opponentBot');
export const OpponentSelf = T('commands/games:opponentSelf');
export const ChallengeAccept = T('commands/games:challengeAccept');
export const ChallengeDecline = T('commands/games:challengeDecline');
export const ChallengeDeclined = FT<{ user: string }>('commands/games:challengeDeclined');
export const NotYourChallenge = T('commands/games:notYourChallenge');

// Matches
export const NotYourGame = T('commands/games:notYourGame');
export const NotYourTurn = T('commands/games:notYourTurn');
export const Turn = FT<{ icon: string; user: string }>('commands/games:turn');
export const Winner = FT<{ user: string }>('commands/games:winner');
export const Draw = T('commands/games:draw');
