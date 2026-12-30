import type {BaseQueryFn} from '@reduxjs/toolkit/query';
import {createApi} from '@reduxjs/toolkit/query/react';
import axios from 'axios';

import {setPersonalBackground} from 'reducers/auth';
import {isSessionExpiredError} from 'components/HttpComponent';
import type HttpComponent from 'components/HttpComponent';

interface IApiRequest {
    url: string,
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    params?: Record<string, unknown>,
    body?: Record<string, unknown>,
}

interface IApiError {
    status: number | 'NETWORK_ERROR' | 'SESSION_EXPIRED' | 'CANCELLED',
    data?: Record<string, unknown>,
}

const httpBaseQuery: BaseQueryFn<IApiRequest, unknown, IApiError> = async ({url, method = 'GET', params, body}, api) => {
    const {http} = api.extra as {http: HttpComponent,};
    const sessionId = http.getSessionId();
    const source = axios.CancelToken.source();
    const cancel = () => source.cancel();
    if (api.signal.aborted) {
        return {error: {status: 'CANCELLED'}};
    }
    api.signal.addEventListener('abort', cancel, {once: true});

    try {
        const {data} = await http.send(method, url, body, {query: params, cancelToken: source.token});
        if (api.signal.aborted || sessionId !== http.getSessionId()) {
            return {error: {status: 'CANCELLED'}};
        }
        if (api.type === 'mutation' && data && typeof data === 'object' && 'personal_background' in data) {
            const {personal_background: background, ...result} = data;
            if (background === null || typeof background === 'string') {
                api.dispatch(setPersonalBackground(background));
            }
            return {data: result};
        }
        return {data: data ?? null};
    } catch (error) {
        if (isSessionExpiredError(error)) {
            return {error: {status: 'SESSION_EXPIRED'}};
        }
        if (api.signal.aborted || sessionId !== http.getSessionId() || (error && axios.isCancel(error))) {
            return {error: {status: 'CANCELLED'}};
        }
        const response = error && axios.isAxiosError(error) ? error.response : undefined;
        const data = response?.data;
        return {error: {
            status: response?.status ?? 'NETWORK_ERROR',
            ...(data && typeof data === 'object' && !Array.isArray(data) ? {data} : {}),
        }};
    } finally {
        api.signal.removeEventListener('abort', cancel);
    }
};

export function getApiErrorStatus(error: unknown) {
    return error && typeof error === 'object' && 'status' in error ? error.status : undefined;
}

export function isCancelledApiError(error: unknown) {
    const status = getApiErrorStatus(error);
    return status === 'SESSION_EXPIRED'
        || status === 'CANCELLED'
        || (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError');
}

export function getApiErrorMessage(error: unknown, ...fields: string[]) {
    const data = error && typeof error === 'object' && 'data' in error ? error.data : undefined;
    if (!data || typeof data !== 'object') {
        return undefined;
    }
    for (const field of fields) {
        const value = data[field];
        const message = Array.isArray(value) ? value.find(item => typeof item === 'string') : value;
        if (typeof message === 'string' && message) return message;
    }
    return undefined;
}

export const appApi = createApi({
    reducerPath: 'serverApi',
    baseQuery: httpBaseQuery,
    tagTypes: [
        'UserProfile', 'UserFeed', 'FriendsFeed', 'NavigationCounts', 'ProfileList', 'ProfileStatistics',
        'Media', 'MediaTracking', 'SearchCatalog', 'QuickSearch', 'Calendar', 'Unwatched', 'GamePrices',
        'Collection', 'CollectionLists', 'Settings', 'GoogleLink', 'TelegramLink', 'RandomPartners', 'ReactionUsers',
    ],
    endpoints: () => ({}),
});
