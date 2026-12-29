import { FT, T, type Value } from '@skyra/http-framework-i18n';

// Root
export const RootName = T('commands/trivia:name');
export const RootDescription = T('commands/trivia:description');

// Options
export const OptionsCategory = 'commands/trivia:optionsCategory';
export const OptionsDifficulty = 'commands/trivia:optionsDifficulty';
export const OptionsType = 'commands/trivia:optionsType';
export const OptionsDuration = 'commands/trivia:optionsDuration';

// Categories, in the same order as OpenTDB's
export const Categories = [
	T('commands/trivia:categoryGeneralKnowledge'),
	T('commands/trivia:categoryBooks'),
	T('commands/trivia:categoryFilm'),
	T('commands/trivia:categoryMusic'),
	T('commands/trivia:categoryTheatres'),
	T('commands/trivia:categoryTelevision'),
	T('commands/trivia:categoryVideoGames'),
	T('commands/trivia:categoryBoardGames'),
	T('commands/trivia:categoryNature'),
	T('commands/trivia:categoryComputers'),
	T('commands/trivia:categoryMathematics'),
	T('commands/trivia:categoryMythology'),
	T('commands/trivia:categorySports'),
	T('commands/trivia:categoryGeography'),
	T('commands/trivia:categoryHistory'),
	T('commands/trivia:categoryPolitics'),
	T('commands/trivia:categoryArt'),
	T('commands/trivia:categoryCelebrities'),
	T('commands/trivia:categoryAnimals'),
	T('commands/trivia:categoryVehicles'),
	T('commands/trivia:categoryComics'),
	T('commands/trivia:categoryGadgets'),
	T('commands/trivia:categoryManga'),
	T('commands/trivia:categoryCartoons')
] as const;

// Difficulties
export const Difficulties = {
	easy: T('commands/trivia:difficultyEasy'),
	medium: T('commands/trivia:difficultyMedium'),
	hard: T('commands/trivia:difficultyHard')
} as const;

// Types
export const TypeMultiple = T('commands/trivia:typeMultiple');
export const TypeBoolean = T('commands/trivia:typeBoolean');

// Game
export const Title = T('commands/trivia:title');
export const Difficulty = FT<Value>('commands/trivia:difficulty');
export const True = T('commands/trivia:true');
export const False = T('commands/trivia:false');
export const Incorrect = FT<{ answer: string }>('commands/trivia:incorrect');
export const AlreadyAnswered = T('commands/trivia:alreadyAnswered');
export const NoAnswer = FT<{ answer: string }>('commands/trivia:noAnswer');
export const Winner = FT<{ user: string; answer: string }>('commands/trivia:winner');
export const NonexistentGame = T('commands/trivia:nonexistentGame');
export const FetchError = T('commands/trivia:fetchError');
