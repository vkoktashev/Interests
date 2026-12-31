import {createContext, useContext} from 'react';
import {setUser} from 'reducers/auth';
import {showNotification} from 'shared/notifications';
import ClientStorage from 'components/ClientStorage';
import HttpComponent from 'components/HttpComponent';
import {createAppStore} from './store';

export function createServices() {
    let store: ReturnType<typeof createAppStore>;
    const http = new HttpComponent({
        clientStorage: new ClientStorage(),
        onSessionExpired: () => {
            store.dispatch(setUser(null));
            showNotification('Сессия истекла. Войдите снова.', 'error');
        },
    }, {apiUrl: import.meta.env.APP_BACKEND_URL});
    store = createAppStore({http});

    return {
        http,
        store,
    };
}

export const ServicesContext = createContext<ReturnType<typeof createServices>>(null);

export function useComponents() {
    return useContext(ServicesContext);
}
