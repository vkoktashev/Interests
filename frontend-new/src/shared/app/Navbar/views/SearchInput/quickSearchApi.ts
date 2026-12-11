import {appApi} from 'application/api';

interface IGameHint {
    slug: string,
    name: string,
    release_date?: string,
    release_date_display?: string,
    poster_path?: string,
    user_status?: string | null,
    game_status?: string | null,
}

interface IMediaHint {
    tmdb_id: number,
    tmdb_name: string,
    tmdb_release_date?: string,
    tmdb_poster_path?: string,
    user_status?: string | null,
}

interface IPersonHint {
    id: number,
    name: string,
    profile_path?: string,
}

export interface IQuickSearchHints {
    games: IGameHint[],
    movies: IMediaHint[],
    shows: IMediaHint[],
}

const quickSearchApi = appApi.injectEndpoints({
    endpoints: build => ({
        quickSearch: build.query<IQuickSearchHints, string>({
            providesTags: ['QuickSearch'],
            async queryFn(query, _api, _options, baseQuery) {
                const params = {query};
                const [games, movies, shows] = await Promise.all([
                    baseQuery({url: '/games/search/', params}),
                    baseQuery({url: '/movies/search/', params}),
                    baseQuery({url: '/shows/search/', params}),
                ]);
                const error = games.error || movies.error || shows.error;
                if (error) {
                    return {error};
                }
                return {
                    data: {
                        games: Array.isArray(games.data) ? games.data : [],
                        movies: Array.isArray(movies.data) ? movies.data : [],
                        shows: Array.isArray(shows.data) ? shows.data : [],
                    },
                };
            },
        }),
        quickPeopleSearch: build.query<IPersonHint[], string>({
            query: query => ({url: '/people/search/', params: {query}}),
        }),
    }),
});

export const {useQuickPeopleSearchQuery, useQuickSearchQuery} = quickSearchApi;
