import {appApi} from 'application/api';

import {MEDIA_SEARCH_PATHS} from './views/mediaSearchFilters';
import type {IMediaSearchFilters, TMediaSearchCategory} from './views/mediaSearchFilters';
import {PC_PLATFORM_ID, POPULAR_PLATFORM_IDS} from './views/searchTypes';
import type {
    IGamePlatform,
    IGameSearchItem,
    IGameSearchResponse,
    IPersonSearchItem,
    IPersonSearchResponse,
    IStudioSearchItem,
    ITmdbMediaItem,
    ITmdbSearchResponse,
    IUserSearchItem,
} from './views/searchTypes';

export const SEARCH_PAGE_SIZE = 12;
export const MEDIA_PAGE_SIZE = 20;
export const TMDB_MAX_PAGES = 500;
export const DEFAULT_SEARCH_PLATFORMS: IGamePlatform[] = [{id: PC_PLATFORM_ID, name: 'PC'}];

export type TSearchRequest = {query: string, page: number,} & (
    | {category: 'Игры', gameTypes: number[], platformIds: number[],}
    | {category: TMediaSearchCategory, filters: Partial<IMediaSearchFilters>,}
    | {category: 'Люди' | 'Студии' | 'Пользователи',}
);

export type TSearchResult = {total: number,} & (
    | {category: 'Игры', items: IGameSearchItem[],}
    | {category: TMediaSearchCategory, items: ITmdbMediaItem[],}
    | {category: 'Люди', items: IPersonSearchItem[],}
    | {category: 'Студии', items: IStudioSearchItem[],}
    | {category: 'Пользователи', items: IUserSearchItem[],}
);

interface IMediaGenre {
    id: number,
    name: string,
}

function estimateTotal(itemsLength: number, page: number) {
    return itemsLength < SEARCH_PAGE_SIZE ? (page - 1) * SEARCH_PAGE_SIZE + itemsLength : page * SEARCH_PAGE_SIZE + 1;
}

const searchApi = appApi.injectEndpoints({
    endpoints: build => ({
        searchCatalog: build.query<TSearchResult, TSearchRequest>({
            providesTags: ['SearchCatalog'],
            query: request => {
                const {category, query, page} = request;
                const params = {query, page, page_size: SEARCH_PAGE_SIZE};
                switch (category) {
                    case 'Игры':
                        return {
                            url: '/games/search/igdb/',
                            params: {
                                ...params,
                                game_types: request.gameTypes.join(',') || 'none',
                                platforms: request.platformIds.join(',') || 'none',
                            },
                        };
                    case 'Фильмы':
                    case 'Сериалы':
                        return {url: `${MEDIA_SEARCH_PATHS[category]}/tmdb/`, params: {query, page, ...request.filters}};
                    case 'Люди':
                        return {url: '/people/search/tmdb/', params};
                    case 'Студии':
                        return {url: '/games/studio/', params};
                    case 'Пользователи':
                        return {url: '/users/search/', params};
                }
            },
            transformResponse: (response: unknown, _meta, {category, page}) => {
                switch (category) {
                    case 'Игры': {
                        const gameResponse = response as IGameSearchResponse;
                        const items = Array.isArray(gameResponse?.results) ? gameResponse.results : [];
                        const total = (page - 1) * SEARCH_PAGE_SIZE + items.length + (gameResponse?.has_next ? 1 : 0);
                        return {category, items, total};
                    }
                    case 'Фильмы':
                    case 'Сериалы': {
                        const mediaResponse = response as ITmdbSearchResponse;
                        const items = Array.isArray(mediaResponse?.results) ? mediaResponse.results : [];
                        const lastPage = Math.min(mediaResponse?.total_pages ?? TMDB_MAX_PAGES, TMDB_MAX_PAGES);
                        const total = Math.min(
                            mediaResponse?.total_results ?? (page - 1) * MEDIA_PAGE_SIZE + items.length,
                            lastPage * MEDIA_PAGE_SIZE,
                        );
                        return {category, items, total};
                    }
                    case 'Люди': {
                        const peopleResponse = response as IPersonSearchResponse;
                        const items = Array.isArray(peopleResponse?.results) ? peopleResponse.results : [];
                        const total = Number(peopleResponse?.total_results) || estimateTotal(items.length, page);
                        return {category, items, total};
                    }
                    case 'Студии': {
                        const {results: items, has_next} = response as {results: IStudioSearchItem[], has_next: boolean};
                        const total = (page - 1) * SEARCH_PAGE_SIZE + items.length + Number(has_next);
                        return {category, items, total};
                    }
                    case 'Пользователи': {
                        const items = Array.isArray(response) ? response as IUserSearchItem[] : [];
                        return {category, items, total: estimateTotal(items.length, page)};
                    }
                }
            },
        }),
        searchPlatforms: build.query<IGamePlatform[], void>({
            query: () => ({url: '/games/search/platforms/'}),
            transformResponse: (response: unknown) => {
                const platforms = Array.isArray(response) ? response as IGamePlatform[] : [];
                const byId = new Map(DEFAULT_SEARCH_PLATFORMS.map(platform => [platform.id, platform]));
                platforms.forEach(platform => {
                    if (Number.isInteger(platform?.id) && platform.id > 0 && platform.name) {
                        byId.set(platform.id, platform);
                    }
                });
                const priority = (id: number) => {
                    const index = POPULAR_PLATFORM_IDS.indexOf(id);
                    return index < 0 ? POPULAR_PLATFORM_IDS.length : index;
                };
                return [...byId.values()].sort((first, second) =>
                    priority(first.id) - priority(second.id) || first.name.localeCompare(second.name)
                );
            },
        }),
        mediaGenres: build.query<IMediaGenre[] | null, TMediaSearchCategory>({
            query: category => ({url: `${MEDIA_SEARCH_PATHS[category]}/genres/`}),
            transformResponse: (response: unknown) => Array.isArray(response)
                ? (response as IMediaGenre[]).slice().sort((first, second) => first.name.localeCompare(second.name, 'ru'))
                : null,
        }),
    }),
});

export const {useMediaGenresQuery, useSearchCatalogQuery, useSearchPlatformsQuery} = searchApi;
