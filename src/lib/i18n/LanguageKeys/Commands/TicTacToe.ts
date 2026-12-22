import { FT, T } from '@skyra/http-framework-i18n';

// Root
export const RootName = T('commands/tic-tac-toe:name');
export const RootDescription = T('commands/tic-tac-toe:description');

// Options
export const OptionsUser = 'commands/tic-tac-toe:optionsUser';

// Game
export const Challenge = FT<{ challenger: string; challengee: string }>('commands/tic-tac-toe:challenge');
