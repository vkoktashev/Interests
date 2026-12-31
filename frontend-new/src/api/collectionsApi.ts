import {appApi} from 'application/api';
import {getTitleContextPath, type ITitleTarget} from './mediaApi';
import type {ICollection} from 'shared/CollectionCard/CollectionCard';

type TDisplayMode = 'mixed' | 'grouped';
type TPrivacy = 'public' | 'private';
type TItemType = 'game' | 'movie' | 'show';

export interface ICollectionItem {
    type: TItemType;
    id: number | string;
    order_id: number;
    name: string;
    release_year: number | null;
    cover_url: string;
    user_status?: string | null;
    score?: number | null;
    spent_time?: number | string | null;
    episodes_count?: number | null;
    watched_episodes_count?: number | null;
    game_status?: string | null;
    caption?: string;
}

export interface ICollectionItems {
    games: ICollectionItem[];
    movies: ICollectionItem[];
    shows: ICollectionItem[];
}

export interface ICollectionDetail {
    id: number;
    title: string;
    description?: string;
    is_subscribed: boolean;
    display_mode: TDisplayMode;
    privacy: TPrivacy;
    created_at: string;
    updated_at: string;
    author: {
        id: number | null;
        username: string;
        gender?: 'male' | 'female' | null;
        is_system?: boolean;
    };
    counts: {
        games: number;
        movies: number;
        shows: number;
    };
    progress?: {
        completed: number;
        total: number;
        percent: number | null;
    };
    items: ICollectionItems;
    ordered_items: ICollectionItem[];
}
export interface ICollectionSearchItem {
    type: TItemType;
    object_id: number;
    name: string;
    release_year: number | null;
    cover_url: string;
    game_status?: string | null;
}

export interface ICollectionSearchResults {
    games: ICollectionSearchItem[];
    movies: ICollectionSearchItem[];
    shows: ICollectionSearchItem[];
}

interface IContainingCollection {
    id: number;
    title: string;
    author: {
        id: number | null;
        username: string;
        is_system?: boolean;
    };
    caption: string;
    position: number;
}

export interface ICollectionListItem {
    id: number;
    title: string;
    contains_item: boolean;
}

interface ICollectionMedia {
    media_type: TItemType,
    object_id: string | number,
}

export interface ICollectionDraft {
    is_system?: boolean,
    title: string,
    description: string,
    display_mode: TDisplayMode,
    privacy: TPrivacy,
}

type TCollectionEntry = ICollectionMedia & {caption: string,};

const collectionPath = (id: string | number) => `/collections/${id}/`;

export const collectionsApi = appApi.injectEndpoints({
    endpoints: build => ({
        collection: build.query<ICollectionDetail, {id: string | number, progressUserId?: string | number,}>({
            query: ({id, progressUserId}) => ({url: collectionPath(id), params: {progress_user_id: progressUserId}}),
            providesTags: (_result, _error, {id}) => [{type: 'Collection', id: String(id)}],
        }),
        editorialCollections: build.query<ICollection[], void>({
            query: () => ({url: '/collections/system/'}),
            providesTags: ['CollectionLists'],
        }),
        containingCollections: build.query<IContainingCollection[], ICollectionMedia>({
            query: params => ({url: '/collections/containing/', params: {...params}}),
            providesTags: ['CollectionLists'],
        }),
        editableCollections: build.query<ICollectionListItem[], ICollectionMedia>({
            query: params => ({url: '/collections/editable/', params: {...params}}),
            providesTags: ['CollectionLists'],
        }),
        collectionContentSearch: build.query<ICollectionSearchResults, string>({
            query: query => ({url: '/collections/content_search/', params: {query}}),
        }),
        createCollection: build.mutation<{id: number,}, ICollectionDraft & {items: TCollectionEntry[],}>({
            query: body => ({url: '/collections/', method: 'POST', body: {...body}}),
            invalidatesTags: (_result, error) => error ? [] : ['CollectionLists', 'UserProfile'],
        }),
        collectionMetadata: build.mutation<unknown, {id: number, values: ICollectionDraft,}>({
            query: ({id, values}) => ({url: collectionPath(id), method: 'PATCH', body: {...values}}),
            invalidatesTags: (_result, error, {id}) => error ? [] : [{type: 'Collection', id: String(id)}, 'CollectionLists', 'UserProfile'],
        }),
        collectionItems: build.mutation<unknown, {id: number, action: 'add_item' | 'remove_item', item: ICollectionMedia | ITitleTarget,}>({
            query: ({id, action, item}) => 'media_type' in item
                ? {url: `${collectionPath(id)}${action}/`, method: 'POST', body: {...item}}
                : {url: getTitleContextPath(item), method: 'POST', body: {collection_id: id, action}},
            invalidatesTags: (_result, error, {id}) => error ? [] : [{type: 'Collection', id: String(id)}, 'CollectionLists'],
        }),
        reorderCollection: build.mutation<unknown, {id: number, items: TCollectionEntry[],}>({
            query: ({id, items}) => ({url: `${collectionPath(id)}reorder/`, method: 'POST', body: {items}}),
            invalidatesTags: (_result, error, {id}) => error ? [] : [{type: 'Collection', id: String(id)}, 'CollectionLists'],
        }),
        cloneCollection: build.mutation<{id: number,}, number>({
            query: id => ({url: `${collectionPath(id)}clone/`, method: 'POST'}),
            invalidatesTags: (_result, error) => error ? [] : ['CollectionLists'],
        }),
        subscribeCollection: build.mutation<{subscribed: boolean,}, {id: number, subscribe: boolean,}>({
            query: ({id, subscribe}) => ({
                url: `${collectionPath(id)}${subscribe ? 'subscribe' : 'unsubscribe'}/`,
                method: 'POST',
            }),
            invalidatesTags: (_result, error, {id}) => error ? [] : [{type: 'Collection', id: String(id)}, 'CollectionLists'],
        }),
        deleteCollection: build.mutation<unknown, number>({
            query: id => ({url: collectionPath(id), method: 'DELETE'}),
            invalidatesTags: (_result, error, id) => error ? [] : [{type: 'Collection', id: String(id)}, 'CollectionLists'],
        }),
    }),
});

export const {
    useCollectionQuery,
    useEditorialCollectionsQuery,
    useContainingCollectionsQuery,
    useEditableCollectionsQuery,
    useCollectionContentSearchQuery,
    useCreateCollectionMutation,
    useCollectionMetadataMutation,
    useCollectionItemsMutation,
    useReorderCollectionMutation,
    useCloneCollectionMutation,
    useSubscribeCollectionMutation,
    useDeleteCollectionMutation,
} = collectionsApi;
