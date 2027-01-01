import {appApi} from 'application/api';
import type {TCalendarMap} from 'routes/CalendarPage/calendarTypes';
import type {IUnwatchedShow} from 'routes/UnwatchedPage/views/types';
import type {ITmdbMediaCardItem} from 'shared/TmdbMediaCard/TmdbMediaCard';

export type ICommunityPick = {
    id: string | number;
    name: string;
    poster_path?: string;
    backdrop_path?: string;
    release_date?: string;
    release_date_display?: string;
    overview?: string;
    genres?: string;
    platforms?: string;
    tags?: string;
    user_status?: string;
    game_status?: string | null;
    ratings_count?: number;
    average_user_score?: number;
    weighted_score?: number;
    platform_score?: number | null;
};

type ICommunityPicksResponse = {
    results: ICommunityPick[];
    count: number;
    page: number;
    page_size: number;
};

const MEDIA_COLLECTIONS = {game: 'games', movie: 'movies', show: 'shows'};
type TMedia = keyof typeof MEDIA_COLLECTIONS;

interface IPlanReminder {
    type: TMedia;
    id: string | number;
    name: string;
    poster: string;
    planned_at: string;
}

const discoveryApi = appApi.injectEndpoints({
    endpoints: build => ({
        navigationCounts: build.query<{calendar: number, unwatched: number, friends: number}, void>({
            query: () => ({
                url: '/users/user/navigation_counts/',
                params: {day: new Date().toLocaleDateString('sv-SE')},
            }),
            providesTags: ['NavigationCounts', 'Calendar', 'Unwatched', 'FriendsFeed'],
        }),
        releaseCalendar: build.query<TCalendarMap, 'personal' | 'public'>({
            query: mode => ({
                url: mode === 'personal' ? '/users/user/release_calendar/' : '/users/user/full_release_calendar/',
            }),
            providesTags: (_result, _error, mode) => mode === 'personal' ? ['Calendar'] : [],
        }),
        unwatched: build.query<IUnwatchedShow[], void>({
            query: () => ({url: '/shows/show/unwatched_episodes/'}),
            providesTags: ['Unwatched'],
        }),
        planReminders: build.query<IPlanReminder[], void>({
            query: () => ({url: '/users/user/plan_reminders/'}),
            providesTags: ['SearchCatalog'],
        }),
        trending: build.query<ITmdbMediaCardItem[], TMedia>({
            query: type => ({url: `/${MEDIA_COLLECTIONS[type]}/trending/`}),
            transformResponse: (response: {results?: ITmdbMediaCardItem[],} | null) =>
                Array.isArray(response?.results) ? response.results : [],
            providesTags: ['SearchCatalog'],
        }),
        communityPicks: build.query<ICommunityPicksResponse, {type: TMedia, limit?: number, page?: number, pageSize?: number,}>({
            query: ({type, limit, page, pageSize}) => ({
                url: `/${MEDIA_COLLECTIONS[type]}/top_rated/`,
                params: {limit, page, page_size: pageSize},
            }),
            transformResponse: (response: Partial<ICommunityPicksResponse> | null, _meta, args) => ({
                results: Array.isArray(response?.results) ? response.results : [],
                count: Number(response?.count || 0),
                page: Number(response?.page || args.page || 1),
                page_size: Number(response?.page_size || args.pageSize || args.limit || 0),
            }),
            providesTags: ['SearchCatalog'],
        }),
    }),
});

export const {useReleaseCalendarQuery, useUnwatchedQuery, usePlanRemindersQuery, useTrendingQuery, useCommunityPicksQuery} = discoveryApi;

export const useNavigationCountsSubscription = discoveryApi.endpoints.navigationCounts.useQuerySubscription;
export const selectNavigationCounts = discoveryApi.endpoints.navigationCounts.select();

export function removeWatchedEpisodes(showId: number, ids: Set<number>) {
    return discoveryApi.util.updateQueryData('unwatched', undefined, shows => {
        const index = shows.findIndex(show => show.tmdb_id === showId);
        if (index < 0) return;

        const show = shows[index];
        for (const season of show.seasons) {
            const remaining = season.episodes.filter(episode => !ids.has(episode.tmdb_id));
            if (remaining.length === season.episodes.length) continue;
            show.watched_episodes_count += season.episodes.length - remaining.length;
            season.episodes = remaining;
        }
        show.seasons = show.seasons.filter(season => season.episodes.length);
        if (!show.seasons.length) shows.splice(index, 1);
    });
}
