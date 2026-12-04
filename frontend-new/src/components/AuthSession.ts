import {jwtDecode} from 'jwt-decode';
import type {IClientStorageComponent} from '@steroidsjs/core/components/ClientStorageComponent';

const SESSION_KEY = 'interests.auth.session';
const STORAGE_DAYS = 180;

export interface IAuthSession {
    id: string,
    accessToken: string | null,
    refreshToken: string | null,
}

function decodeSession(value: string | null): IAuthSession | null {
    try {
        const session = JSON.parse(value || 'null') as IAuthSession | null;
        if (typeof session?.id === 'string'
            && (typeof session.accessToken === 'string' || session.accessToken === null)
            && (typeof session.refreshToken === 'string' || session.refreshToken === null)) {
            return session;
        }
    } catch {
        // A corrupt saved value can't identify a session.
    }

    return null;
}

function tokenId(token: string | null): string | undefined {
    try {
        return token ? jwtDecode(token).jti : undefined;
    } catch {
        return undefined;
    }
}

function readLegacyToken(storage: IClientStorageComponent, key: string): string | null {
    const token = storage.get(key, 'local');
    return token && token !== 'null' && token !== 'undefined' ? token : null;
}

export default class AuthSession {
    constructor(private readonly storage: IClientStorageComponent) {}

    read(): IAuthSession | null {
        const saved = this.storage.get(SESSION_KEY, 'local');
        if (saved !== null && saved !== undefined) {
            return decodeSession(saved);
        }

        const accessToken = readLegacyToken(this.storage, 'accessToken');
        const refreshToken = readLegacyToken(this.storage, 'refreshToken');
        if (!accessToken && !refreshToken) {
            return null;
        }

        return this.start(accessToken, refreshToken);
    }

    start(accessToken: string | null, refreshToken: string | null): IAuthSession {
        const id = tokenId(refreshToken) || tokenId(accessToken)
            || window.crypto.getRandomValues(new Uint32Array(4)).join('-');
        const session = {
            id,
            accessToken,
            refreshToken,
        };
        this.write(session);
        this.storage.remove('accessToken', 'local');
        this.storage.remove('refreshToken', 'local');
        return session;
    }

    write(session: IAuthSession | null): void {
        // Persist both tokens together. The explicit null also prevents legacy tabs from restoring a logged-out session.
        this.storage.set(SESSION_KEY, JSON.stringify(session), 'local', STORAGE_DAYS);
    }

    subscribe(onChange: () => void): () => void {
        const onStorage = (event: StorageEvent) => {
            if (event.storageArea !== window.localStorage) {
                return;
            }
            if (event.key === null || (event.key === SESSION_KEY
                && decodeSession(event.oldValue)?.id !== decodeSession(event.newValue)?.id)) {
                onChange();
            }
        };

        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }
}
