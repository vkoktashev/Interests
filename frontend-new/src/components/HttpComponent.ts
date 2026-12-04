import axios, {AxiosRequestConfig, AxiosResponse, CancelToken, Method, ResponseType} from 'axios';
import {setUser} from '@steroidsjs/core/actions/auth';
import {showNotification} from '@steroidsjs/core/actions/notifications';
import type {IComponents} from '@steroidsjs/core/providers/ComponentsProvider';

import AuthSession, {IAuthSession} from './AuthSession';

const REFRESH_PATH = '/users/auth/refresh-token/';
const REFRESH_TIMEOUT_MS = 10000;
const REFRESH_LOCK = 'interests.auth.refresh';
const PUBLIC_AUTH_PATHS = new Set([
    REFRESH_PATH,
    '/users/auth/login/',
    '/users/auth/google_login/',
    '/users/auth/signup/',
    '/users/auth/google_signup_prepare/',
    '/users/auth/google_signup_complete/',
    '/users/auth/confirm_email/',
    '/users/auth/password_reset/',
    '/users/auth/confirm_password_reset/',
]);
const INVALID_SESSION_CODES = new Set([
    'token_not_valid',
    'no_active_account',
    'user_not_found',
    'user_inactive',
    'password_changed',
]);

interface IRequestOptions {
    query?: Record<string, unknown>,
    cancelToken?: CancelToken,
    responseType?: ResponseType,
    timeout?: number,
}

interface IRefreshResponse {
    accessToken: string,
    refreshToken?: string,
}

function isJwtRejection(error: unknown): boolean {
    if (!error || !axios.isAxiosError(error)) {
        return false;
    }
    return error.response?.status === 401 && INVALID_SESSION_CODES.has(error.response.data?.code);
}

export const isSessionExpiredError = (error: unknown): boolean => Boolean((error as {isSessionExpired?: boolean,})?.isSessionExpired);

function hasSameTokens(first: IAuthSession, second: IAuthSession): boolean {
    return first.accessToken === second.accessToken && first.refreshToken === second.refreshToken;
}

export default class HttpComponent {
    readonly apiUrl: string;

    private readonly session: AuthSession;

    private readonly axios = axios.create({
        withCredentials: true,
        headers: {'X-Requested-With': 'XMLHttpRequest'},
    });

    private refreshing: {sessionId: string, promise: Promise<IAuthSession>,} | null = null;

    private expired: {sessionId: string, error: Error,} | null = null;

    constructor(private readonly components: IComponents, config: {apiUrl?: string,} = {}) {
        const origin = typeof window === 'undefined' ? '' : window.location.origin;
        this.apiUrl = (config.apiUrl || origin).replace(/\/+$/, '');
        this.session = new AuthSession(components.clientStorage);
    }

    getSessionId(): string | null {
        return this.session.read()?.id ?? null;
    }

    subscribeToSessionChanges(onChange: () => void): () => void {
        return this.session.subscribe(onChange);
    }

    onLogin({accessToken, refreshToken}: {accessToken: string, refreshToken?: string,}): void {
        if (typeof accessToken !== 'string' || !accessToken) {
            throw new Error('Login response is missing an access token');
        }
        this.session.start(accessToken, refreshToken || null);
        this.expired = null;
    }

    onLogout(): void {
        this.session.write(null);
        this.expired = null;
    }

    async getAccessToken(): Promise<string | null> {
        return this.session.read()?.accessToken ?? null;
    }

    getUrl(url: string): string {
        return /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(url)
            ? url
            : `${this.apiUrl}/${url.replace(/^\/+/, '')}`;
    }

    async get(url: string, params = {}, options?: IRequestOptions) {
        return (await this.send('GET', url, params, options)).data;
    }

    async post(url: string, body = {}, options?: IRequestOptions) {
        return (await this.send('POST', url, body, options)).data;
    }

    async delete(url: string, body = {}, options?: IRequestOptions) {
        return (await this.send('DELETE', url, body, options)).data;
    }

    async send(method: string, url: string, body = {}, options: IRequestOptions = {}): Promise<AxiosResponse> {
        const requestUrl = this.getUrl(url ?? window.location.pathname);
        const isGet = method.toUpperCase() === 'GET';
        const config: AxiosRequestConfig = {
            method: method as Method,
            url: requestUrl,
            params: isGet ? {
                ...body,
                ...options.query,
            } : options.query,
            data: isGet ? undefined : body,
            cancelToken: options.cancelToken,
            responseType: options.responseType,
            timeout: options.timeout,
        };

        const apiPrefix = `${this.apiUrl}/`;
        if (!requestUrl.startsWith(apiPrefix)) {
            return this.axios.request({
                ...config,
                withCredentials: false,
            });
        }
        const path = '/' + requestUrl.slice(apiPrefix.length).split(/[?#]/, 1)[0].replace(/\/+$/, '') + '/';
        if (PUBLIC_AUTH_PATHS.has(path)) {
            return this.axios.request(config);
        }

        const session = this.session.read();
        if (!session) {
            return this.axios.request(config);
        }
        if (!session.accessToken && session.refreshToken) {
            const refreshed = await this.refresh(session);
            return this.sendWithSession(config, refreshed);
        }

        try {
            return await this.sendWithSession(config, session);
        } catch (error) {
            // Older versions of /init returned 401 without a JWT error code.
            const initRejected = path === '/init/'
                && !!error
                && axios.isAxiosError(error)
                && error.response?.status === 401
                && error.response.data?.detail === 'Invalid token.';
            if (!isJwtRejection(error) && !initRejected) {
                throw error;
            }

            const current = this.requireSession(session.id);
            if (!current.refreshToken) {
                throw this.expireSession(current, error);
            }
            const refreshed = await this.refresh(session);
            return this.sendWithSession(config, refreshed);
        }
    }

    private requireSession(id: string): IAuthSession {
        const current = this.session.read();
        if (current?.id === id) {
            return current;
        }
        if (!current && this.expired?.sessionId === id) {
            throw this.expired.error;
        }
        throw new axios.Cancel('Session changed');
    }

    private async sendWithSession(config: AxiosRequestConfig, session: IAuthSession): Promise<AxiosResponse> {
        this.requireSession(session.id);
        const response = await this.axios.request({
            ...config,
            headers: session.accessToken ? {Authorization: `Bearer ${session.accessToken}`} : undefined,
        });
        this.requireSession(session.id);
        return response;
    }

    private refresh(previous: IAuthSession): Promise<IAuthSession> {
        const current = this.requireSession(previous.id);
        if (!hasSameTokens(current, previous)) {
            return Promise.resolve(current);
        }
        if (this.refreshing?.sessionId === current.id) {
            return this.refreshing.promise;
        }

        // Web Locks also coalesce refreshes from different tabs where the browser supports them.
        const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
        const renew = () => this.requestNewTokens(current);
        const pending = locks ? locks.request(REFRESH_LOCK, renew) as Promise<IAuthSession> : renew();
        const promise = pending.finally(() => {
            if (this.refreshing?.promise === promise) {
                this.refreshing = null;
            }
        });
        this.refreshing = {
            sessionId: current.id,
            promise,
        };
        return promise;
    }

    private async requestNewTokens(previous: IAuthSession): Promise<IAuthSession> {
        const current = this.requireSession(previous.id);
        if (!hasSameTokens(current, previous)) {
            return current;
        }

        let tokens: IRefreshResponse;
        try {
            const response = await this.axios.post<IRefreshResponse>(
                this.getUrl(REFRESH_PATH),
                {refreshToken: current.refreshToken},
                {timeout: REFRESH_TIMEOUT_MS},
            );
            tokens = response.data;
        } catch (error) {
            const latest = this.requireSession(current.id);
            if (!hasSameTokens(latest, current)) {
                return latest;
            }
            throw isJwtRejection(error) ? this.expireSession(current, error) : error;
        }

        const latest = this.requireSession(current.id);
        if (!hasSameTokens(latest, current)) {
            return latest;
        }
        if (typeof tokens?.accessToken !== 'string' || !tokens.accessToken) {
            throw new Error('Refresh response is missing an access token');
        }

        const refreshed: IAuthSession = {
            ...current,
            accessToken: tokens.accessToken,
            refreshToken: typeof tokens.refreshToken === 'string' && tokens.refreshToken
                ? tokens.refreshToken
                : current.refreshToken,
        };
        this.session.write(refreshed);
        return refreshed;
    }

    private expireSession(session: IAuthSession, error: unknown): Error {
        const current = this.requireSession(session.id);
        if (!hasSameTokens(current, session)) {
            throw new axios.Cancel('Session already refreshed');
        }
        const sessionError = Object.assign(new Error('Session expired'), {
            isSessionExpired: true,
            response: axios.isAxiosError(error) ? error.response : undefined,
        });
        this.session.write(null);
        this.expired = {
            sessionId: session.id,
            error: sessionError,
        };
        this.components.store.dispatch(setUser(null));
        this.components.store.dispatch(showNotification(
            'Сессия истекла. Войдите снова.',
            'error',
        ));
        return sessionError;
    }
}
