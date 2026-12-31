import {showNotification} from 'actions/notifications';

export const savedNotification = () => showNotification('Сохранено', 'success', {
    timeOut: 1800,
});

export const saveFailedNotification = () => showNotification('Не удалось сохранить', 'error');
