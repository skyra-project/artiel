import { FT, T } from '@skyra/http-framework-i18n';

// Root
export const RootName = T('commands/connect-four:name');
export const RootDescription = T('commands/connect-four:description');

// Options
export const OptionsUser = 'commands/connect-four:optionsUser';
export const OptionsDifficulty = 'commands/connect-four:optionsDifficulty';

// Difficulties
export const DifficultyEasy = T('commands/connect-four:difficultyEasy');
export const DifficultyMedium = T('commands/connect-four:difficultyMedium');
export const DifficultyHard = T('commands/connect-four:difficultyHard');

// Game
export const Challenge = FT<{ challenger: string; challengee: string }>('commands/connect-four:challenge');
