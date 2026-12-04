import {useSyncExternalStore} from 'react';

type Theme = 'dark' | 'light';

const STORAGE_KEY = 'interests.theme';
const themeListeners = new Set<() => void>();

function getTheme(): Theme {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function applyTheme(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    themeListeners.forEach(listener => listener());
}

function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY) {
        applyTheme(event.newValue === 'light' ? 'light' : 'dark');
    }
}

function subscribeToTheme(listener: () => void) {
    themeListeners.add(listener);
    if (themeListeners.size === 1) window.addEventListener('storage', onStorage);
    return () => {
        themeListeners.delete(listener);
        if (themeListeners.size === 0) window.removeEventListener('storage', onStorage);
    };
}

export function initializeTheme() {
    try {
        applyTheme(window.localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark');
    } catch {
        applyTheme('dark');
    }
}

export function toggleTheme() {
    const theme = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(theme);
    try {
        window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
        // The current page still uses the selected theme when storage is unavailable.
    }
}

export function useTheme() {
    return useSyncExternalStore(subscribeToTheme, getTheme);
}
