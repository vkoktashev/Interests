import Cookies from 'js-cookie';

function getLocalStorage(): Storage | null {
    const probe = 'interests.auth.storage-check';
    try {
        const storage = window.localStorage;
        storage.setItem(probe, '1');
        storage.removeItem(probe);
        return storage;
    } catch {
        return null;
    }
}

export default class ClientStorage {
    readonly area = getLocalStorage();

    get(key: string): string | null {
        return this.area ? this.area.getItem(key) : Cookies.get(key) ?? null;
    }

    set(key: string, value: string, expiresInDays: number): void {
        if (this.area) {
            this.area.setItem(key, value);
        } else {
            Cookies.set(key, value, {expires: expiresInDays});
        }
    }

    remove(key: string): void {
        if (this.area) {
            this.area.removeItem(key);
        } else {
            Cookies.remove(key);
        }
    }
}
