import { FT, T } from '@skyra/http-framework-i18n';

// Root
export const RootName = T('commands/hunger-games:name');
export const RootDescription = T('commands/hunger-games:description');

// Options
export const OptionsTributes = 'commands/hunger-games:optionsTributes';
export const OptionsAutoSkip = 'commands/hunger-games:optionsAutoSkip';

// Tributes
export const SelectTributes = T('commands/hunger-games:selectTributes');
export const SelectPlaceholder = T('commands/hunger-games:selectPlaceholder');
export const InvalidAmount = FT<{ minimum: number; maximum: number }>('commands/hunger-games:invalidAmount');
export const RepeatedTribute = T('commands/hunger-games:repeatedTribute');

// Controls
export const NotHost = T('commands/hunger-games:notHost');
export const NonexistentGame = T('commands/hunger-games:nonexistentGame');
export const Proceed = T('commands/hunger-games:proceed');
export const Stop = T('commands/hunger-games:stop');

// Game
export const HeaderBloodbath = T('commands/hunger-games:headerBloodbath');
export const HeaderDay = FT<{ turn: number }>('commands/hunger-games:headerDay');
export const HeaderNight = FT<{ turn: number }>('commands/hunger-games:headerNight');
export const Deaths = FT<{ count: number }>('commands/hunger-games:deaths');
export const Stopped = T('commands/hunger-games:stopped');
export const Expired = T('commands/hunger-games:expired');
export const Winner = FT<{ winner: string }>('commands/hunger-games:winner');

// Events, `{1}` is the first tribute, and `{1T}` is the first tribute dying
export const EventsBloodbath = T<readonly string[]>('commands/hunger-games:eventsBloodbath');
export const EventsDay = T<readonly string[]>('commands/hunger-games:eventsDay');
export const EventsNight = T<readonly string[]>('commands/hunger-games:eventsNight');
