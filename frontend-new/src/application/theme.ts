import {type MouseEvent, useSyncExternalStore} from 'react';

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

function switchTheme() {
    const theme = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(theme);
    try {
        window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
        // The current page still uses the selected theme when storage is unavailable.
    }
}

export function toggleTheme(event: MouseEvent<HTMLButtonElement>) {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        switchTheme();
        return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const {style} = document.documentElement;
    style.setProperty('--theme-origin', `${x}px ${y}px`);
    style.setProperty('--theme-radius', `${Math.ceil(radius)}px`);
    const transition = document.startViewTransition(switchTheme);
    transition.types?.add('theme');
}

export function useTheme() {
    return useSyncExternalStore(subscribeToTheme, getTheme);
}
