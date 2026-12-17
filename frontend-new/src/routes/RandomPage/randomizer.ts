export const RANDOM_CATEGORIES = [
    {id: 'games', label: 'Игры', genreField: 'gameGenreIds', genreLabel: 'Жанры игр'},
    {id: 'shows', label: 'Сериалы', genreField: 'showGenreIds', genreLabel: 'Жанры сериалов'},
    {id: 'movies', label: 'Фильмы', genreField: 'movieGenreIds', genreLabel: 'Жанры фильмов'},
] as const;

export type TRandomCategory = typeof RANDOM_CATEGORIES[number]['id'];

export const RANDOMIZER_MODES = [
    {
        id: 'reel',
        label: 'Лента постеров',
    },
    {
        id: 'deck',
        label: 'Стопка карточек',
    },
    {
        id: 'wheel',
        label: 'Круглое колесо',
    },
] as const;

export type TRandomizerMode = typeof RANDOMIZER_MODES[number]['id'];

export interface IRandomizerValues {
    games: boolean,
    shows: boolean,
    movies: boolean,
    gameGenreIds: number[],
    showGenreIds: number[],
    movieGenreIds: number[],
    endedOnly: boolean,
    source: 'plans' | 'shared' | 'catalog',
    skipAnimation: boolean,
    otherUserId: number | null,
}

export type TRandomCandidate = {
    type: 'game',
    name: string,
    slug: string,
    poster_path?: string | null,
    game_status?: string | null,
} | {
    type: 'movie' | 'show',
    tmdb_id: number,
    tmdb_name: string,
    tmdb_poster_path?: string | null,
};

export type TRandomDraw =
    | {phase: 'idle' | 'loading',}
    | {phase: 'empty' | 'error', message: string,}
    | {phase: 'spinning', candidates: TRandomCandidate[],}
    | {phase: 'result', winner: TRandomCandidate,};

export function getCandidateTitle(candidate: TRandomCandidate) {
    return (candidate.type === 'game' ? candidate.name : candidate.tmdb_name) || 'Без названия';
}

export function getCandidatePoster(candidate: TRandomCandidate) {
    return candidate.type === 'game' ? candidate.poster_path : candidate.tmdb_poster_path;
}
