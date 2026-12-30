import {appApi} from 'application/api';
import type {ICollection} from 'shared/CollectionCard/CollectionCard';

import type {IPersonalityScoreStat, IScoreComparison, IUserStats} from './views/StatisticsBlock/types';

export type TProfileListTab = 'games' | 'movies' | 'shows' | 'people' | 'friends';
export type TPersonalityTopType = 'actors' | 'directors' | 'studios';

interface IPersonalityPage {
    results: IPersonalityScoreStat[],
    page: number,
    page_size: number,
    total: number,
}

interface ILikedWork {
    type: 'movie' | 'show',
    id: number,
    name: string,
    year: number | null,
}

export interface ILogReaction {
    emoji: string,
    count: number,
    selected: boolean,
}

interface IReactionUsersPage {
    users: {id: number, username: string, gender: 'male' | 'female' | null, reacted_at: string | null,}[],
    next_page: number | null,
    count: number,
}

interface ILogKey {
    type: string,
    id: number,
}

export interface IUserProfile {
    id?: number,
    username: string,
    is_available: boolean,
    backdrop_path?: string | null,
    is_followed?: boolean,
    gender?: 'male' | 'female' | null,
    avatar?: string,
    image?: string,
    items_count?: number,
    joined_year?: number,
    games_count?: number,
    movies_count?: number,
    shows_count?: number,
    activity_count_30d?: number,
    collections_count?: number,
    last_activity?: string | null,
    followed_users_count?: number,
}

export interface ILogFilters {
    page: number,
    page_size: number,
    query: string,
    filters: string[],
    actions: string[],
}

export interface IActivityTarget {
    id: number | string,
    name: string,
    original_name?: string,
    year?: number,
    cover_url: string,
    backdrop_url?: string,
    season_number?: number,
    episode_number?: number,
}

interface IChange<T> {
    from?: T,
    to: T,
}

interface ISeasonProgress {
    season: number,
    watched: number,
    total: number,
}

export interface IActivityItem {
    target: IActivityTarget,
    changes: {
        actor_likes?: Record<string, string>,
        director_likes?: Record<string, string>,
        liked?: boolean,
        status?: IChange<string>,
        review?: IChange<string>,
        score?: IChange<number> & {progress?: ISeasonProgress},
        spent_time?: IChange<number>,
        episodes?: IChange<number> & {numbers?: [number, number][], progress?: ISeasonProgress | null},
        is_following?: IChange<boolean>,
        is_tracking?: IChange<boolean>,
    },
}

export interface IActivityEvent {
    id: number,
    type: 'activity' | `source_${string}`,
    kind: 'media_update' | 'plans' | 'follow' | 'episodes' | 'episode_progress',
    target_type: 'game' | 'movie' | 'show' | 'season' | 'episode' | 'person' | 'user',
    user: {id: number, username: string, gender: IUserProfile['gender']},
    created_at: string,
    updated_at: string,
    items: IActivityItem[],
    reactions: ILogReaction[],
}

interface IProfileFeed {
    seen_through?: string,
    count: number,
    log: IActivityEvent[],
    compact_feed?: boolean,
}

const userProfilePath = (userId: number) => `/users/user/${userId}/`;
const profileLogPath = (userId: number) => `${userProfilePath(userId)}log/`;

const profileApi = appApi.injectEndpoints({
    endpoints: build => ({
        userProfile: build.query<IUserProfile, number>({
            query: userId => ({url: userProfilePath(userId)}),
            providesTags: (_result, _error, userId) => [{type: 'UserProfile', id: userId}],
        }),
        profileList: build.query<unknown[], {userId: number, tab: TProfileListTab,}>({
            query: ({userId, tab}) => ({url: `${userProfilePath(userId)}${tab}/`}),
            providesTags: (_result, _error, {tab}) => [{type: 'ProfileList', id: tab}],
        }),
        profileCollections: build.query<ICollection[], {userId: number, ordering: string,}>({
            providesTags: ['CollectionLists'],
            query: ({userId, ordering}) => ({
                url: '/collections/',
                params: {author_id: userId, progress_user_id: userId, ordering},
            }),
        }),
        profileStatistics: build.query<IUserStats, {userId: number, timezone: string,}>({
            providesTags: (_result, _error, {userId}) => [{type: 'ProfileStatistics', id: userId}],
            query: ({userId, timezone}) => ({
                url: `/analytics/users/${userId}/stats/`,
                params: {tz: timezone},
            }),
        }),
        scoreComparison: build.query<IScoreComparison[], number>({
            providesTags: ['ProfileStatistics'],
            query: userId => ({url: `/analytics/users/${userId}/score-comparison/`}),
        }),
        personalityTop: build.query<IPersonalityPage, {userId: number, type: TPersonalityTopType, page: number}>({
            query: ({userId, type, page}) => ({
                url: `/analytics/users/${userId}/top-personalities/`,
                params: {type, page},
            }),
            providesTags: ['ProfileStatistics'],
        }),
        likedWorks: build.query<ILikedWork[], {
            userId: number,
            type: Exclude<TPersonalityTopType, 'studios'>,
            personId: number,
        }>({
            query: ({userId, type, personId}) => ({
                url: `/analytics/users/${userId}/top-personalities/${personId}/works/`,
                params: {type},
            }),
            providesTags: ['ProfileStatistics'],
        }),
        profileFeed: build.query<IProfileFeed, {userId: number, friends: boolean, filters: ILogFilters, guestCompact?: boolean,}>({
            query: ({userId, friends, filters, guestCompact}) => ({
                url: friends ? '/users/user/friends_log/' : profileLogPath(userId),
                params: {...filters, feed: guestCompact ? 'compact' : 'auto'},
            }),
            providesTags: (_result, _error, {friends, userId}) => friends ? ['FriendsFeed'] : [{type: 'UserFeed', id: userId}],
        }),
        markFriendsSeen: build.mutation<void, string>({
            query: through => ({
                url: '/users/user/friends_log_seen/',
                method: 'PUT',
                body: {seen_through: through},
            }),
            invalidatesTags: (_result, error) => error ? [] : ['NavigationCounts'],
        }),
        followProfile: build.mutation<{is_following: boolean,}, {userId: number, viewerId?: number, isFollowing: boolean,}>({
            query: ({userId, isFollowing}) => ({
                url: `${userProfilePath(userId)}follow/`,
                method: 'PUT',
                body: {is_following: isFollowing},
            }),
            invalidatesTags: (_result, error, {userId, viewerId}) => error ? [] : [
                {type: 'UserProfile', id: userId},
                ...(viewerId ? [
                    {type: 'UserProfile' as const, id: viewerId},
                    {type: 'UserFeed' as const, id: viewerId},
                    {type: 'ProfileStatistics' as const, id: viewerId},
                ] : []),
                {type: 'ProfileList', id: 'friends'}, 'FriendsFeed', 'RandomPartners',
            ],
        }),
        deleteProfileLog: build.mutation<unknown, {userId: number, logId: number, logType: string,}>({
            query: ({userId, logId, logType}) => ({
                url: profileLogPath(userId),
                method: 'DELETE',
                body: {type: logType, id: logId},
            }),
            invalidatesTags: (_result, error, {userId, logId, logType}) => error ? [] : [
                {type: 'UserProfile', id: userId}, {type: 'UserFeed', id: userId},
                {type: 'ProfileStatistics', id: userId},
                {type: 'ReactionUsers', id: `${logType}:${logId}`}, 'FriendsFeed',
            ],
        }),
        reactionUsers: build.infiniteQuery<IReactionUsersPage, ILogKey & {emoji: string,}, number>({
            infiniteQueryOptions: {
                initialPageParam: 1,
                getNextPageParam: lastPage => lastPage.next_page ?? undefined,
            },
            query: ({queryArg, pageParam}) => ({
                url: '/users/user/log_reaction_users/',
                params: {...queryArg, page: pageParam},
            }),
            providesTags: (_result, _error, {id, type}) => [{type: 'ReactionUsers', id: `${type}:${id}`}],
        }),
        setLogReaction: build.mutation<{reactions: ILogReaction[],}, ILogKey & {emoji: string | null,}>({
            query: body => ({url: '/users/user/log_reaction/', method: 'PUT', body: {...body}}),
            invalidatesTags: (_result, error, {id, type}) => error ? [] : [
                {type: 'ReactionUsers', id: `${type}:${id}`}, 'UserFeed', 'FriendsFeed',
            ],
        }),
    }),
});

export {profileApi};

export const {
    useUserProfileQuery,
    useProfileListQuery,
    useProfileCollectionsQuery,
    useProfileStatisticsQuery,
    useScoreComparisonQuery,
    useProfileFeedQuery,
    useMarkFriendsSeenMutation,
    usePersonalityTopQuery,
    useLikedWorksQuery,
    useFollowProfileMutation,
    useDeleteProfileLogMutation,
    useReactionUsersInfiniteQuery,
    useSetLogReactionMutation,
} = profileApi;
