import type {ICollectionListItem} from './collectionsApi';
import {appApi} from 'application/api';
import type {IGamePricesResponse} from 'interfaces/IGamePrice';
import type {ITmdbMediaCardItem} from 'shared/TmdbMediaCard/TmdbMediaCard';

const MEDIA_PATHS = {
    game: '/games/game',
    movie: '/movies/movie',
    show: '/shows/show',
    person: '/people/person',
};

const PROFILE_TABS = {game: 'games', movie: 'movies', show: 'shows', person: 'people'};

export type TCreditRole = 'actor' | 'director';

export interface ICreditTarget {
    type: 'movie' | 'show',
    id: string | number,
}

interface ICreditLike {
    target: ICreditTarget,
    personId: number,
    role: TCreditRole,
    liked: boolean,
}

export interface IMediaTarget {
    type: keyof typeof MEDIA_PATHS,
    id: string | number,
    season?: string | number,
    episode?: string | number,
}

export interface ITitleTarget {
    type: 'game' | 'movie' | 'show',
    id: string,
}

interface ITitleContext {
    name: string | null,
    status: string,
    score: number,
    collections: ICollectionListItem[],
}

export function getTitleContextPath({type, id}: IMediaTarget) {
    return `/title-context/${type}/${encodeURIComponent(id)}/`;
}

interface IMediaUpdate {
    target: IMediaTarget,
    update: Record<string, unknown>,
    updatesUnwatchedCache?: boolean,
    action?: 'episodes' | 'complete' | 'track' | 'context',
}

interface ITrailer {
    external_id?: string,
    name?: string,
    url?: string,
    source?: string,
    platform?: string,
    type?: string,
}

export function getMediaPath({type, id, season, episode}: IMediaTarget) {
    const seasonPath = season === undefined ? '' : `season/${season}/`;
    const episodePath = episode === undefined ? '' : `episode/${episode}/`;
    return `${MEDIA_PATHS[type]}/${encodeURIComponent(id)}/${seasonPath}${episodePath}`;
}

export const mediaApi = appApi.injectEndpoints({
    endpoints: build => ({
        titleContext: build.query<ITitleContext, ITitleTarget>({
            query: target => ({url: getTitleContextPath(target)}),
            providesTags: (_result, _error, {type, id}) => [
                {type: 'MediaTracking', id: `${type}:${id}`},
                'CollectionLists',
            ],
        }),
        mediaDetail: build.query<any, IMediaTarget>({
            query: target => ({url: getMediaPath(target)}),
            serializeQueryArgs: ({queryArgs}) => getMediaPath(queryArgs),
            providesTags: (_result, _error, {type, id}) => [
                {type: 'Media', id: `${type}:${id}`},
                ...(type === 'person' ? [{type: 'Media' as const, id: 'people'}] : []),
            ],
        }),
        mediaUserInfo: build.query<any, IMediaTarget>({
            query: target => ({url: `${getMediaPath(target)}user_info/`}),
            serializeQueryArgs: ({queryArgs}) => getMediaPath(queryArgs) + 'user_info/',
            providesTags: (_result, _error, {type, id}) => [{type: 'MediaTracking', id: `${type}:${id}`}],
        }),
        setCreditLike: build.mutation<void, ICreditLike>({
            query: ({target, personId, role, liked}) => ({
                url: getMediaPath(target) + role + '_like/',
                method: 'PUT',
                body: {person_id: personId, liked},
            }),
            invalidatesTags: (_result, error, {target, personId}) => error ? [] : [
                {type: 'MediaTracking', id: target.type + ':' + target.id},
                {type: 'MediaTracking', id: 'person:' + personId},
                'UserProfile', 'UserFeed', 'FriendsFeed', 'ProfileStatistics',
            ],
        }),
        gameTime: build.query<any, string>({
            query: id => ({url: `${getMediaPath({type: 'game', id})}hltb/`}),
        }),
        gamePrices: build.query<IGamePricesResponse, string>({
            query: id => ({url: `${getMediaPath({type: 'game', id})}prices/`}),
            providesTags: ['GamePrices'],
        }),
        trailers: build.query<ITrailer[], string>({
            query: url => ({url}),
            transformResponse: (response: unknown) => Array.isArray(response) ? response : [],
        }),
        recommendations: build.query<ITmdbMediaCardItem[], string>({
            query: url => ({url}),
            providesTags: ['SearchCatalog'],
            transformResponse: (response: {results?: ITmdbMediaCardItem[],} | null) =>
                Array.isArray(response?.results) ? response.results : [],
        }),
        updateMediaTracking: build.mutation<any, IMediaUpdate>({
            query: ({target, update, action}) => {
                // A queued menu edit can be merged with a review or playtime edit from the detail page.
                const menuOnly = action === 'context' && Object.keys(update).every(key => key === 'status' || key === 'score');
                const suffix = action && action !== 'context' ? `${action}/` : '';
                return {
                    url: menuOnly ? getTitleContextPath(target) : getMediaPath(target) + suffix,
                    method: 'PUT',
                    body: update,
                };
            },
            invalidatesTags: (_result, error, {target: {type, id}, updatesUnwatchedCache}) => error ? [] : [
                {type: 'MediaTracking', id: `${type}:${id}`},
                ...(type === 'person' ? [{type: 'Media' as const, id: `${type}:${id}`}] : []),
                ...(type === 'movie' || type === 'show' ? [{type: 'Media' as const, id: 'people'}] : []),
                {type: 'ProfileList', id: PROFILE_TABS[type]},
                {type: 'ProfileList', id: 'people'},
                'UserProfile', 'UserFeed', 'FriendsFeed', 'ProfileStatistics',
                'SearchCatalog', 'QuickSearch', 'Collection', 'CollectionLists',
                'Calendar', ...(type === 'show' && !updatesUnwatchedCache ? ['Unwatched' as const] : []),
            ],
        }),
    }),
});

export const {
    useTitleContextQuery,
    useMediaDetailQuery,
    useMediaUserInfoQuery,
    useSetCreditLikeMutation,
    useGameTimeQuery,
    useGamePricesQuery,
    useTrailersQuery,
    useRecommendationsQuery,
    useUpdateMediaTrackingMutation,
} = mediaApi;
