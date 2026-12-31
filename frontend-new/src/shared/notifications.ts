import {toast} from 'sonner';
import type {ReactNode} from 'react';

const durations = {
    success: 3500,
    info: 4500,
    warning: 6000,
    error: 8000,
};

interface NotificationOptions {
    position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left',
    timeOut?: number,
}

export const showNotification = (
    message: ReactNode,
    type: keyof typeof durations = 'success',
    {position = 'top-right', timeOut = durations[type]}: NotificationOptions = {},
): void => {
    toast[type](message, {
        // Repeated saves update the same notification instead of filling the stack.
        id: typeof message === 'string' ? `${position}:${type}:${message}` : undefined,
        position,
        duration: timeOut > 0 ? timeOut : Infinity,
    });
};

export const savedNotification = () => showNotification('Сохранено', 'success', {
    timeOut: 1800,
});

export const saveFailedNotification = () => showNotification('Не удалось сохранить', 'error');
