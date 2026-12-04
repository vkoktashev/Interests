import {configureStore} from '@reduxjs/toolkit';
import type {ThunkAction, UnknownAction} from '@reduxjs/toolkit';

import type HttpComponent from 'components/HttpComponent';
import rootReducer from 'reducers';
import type {RootState} from 'reducers';

interface ThunkServices {
    http: Pick<HttpComponent, 'onLogin' | 'onLogout'>,
}

export function createAppStore(services: ThunkServices) {
    return configureStore({
        reducer: rootReducer,
        middleware: getDefaultMiddleware => getDefaultMiddleware({
            thunk: {extraArgument: services},
            // Dialogs contain React components and callbacks. Notifications can render a React node.
            serializableCheck: {
                ignoredActionPaths: [
                    'meta.arg',
                    'meta.baseQueryMeta',
                    'payload.options.pollingInterval',
                    'payload.component',
                    'payload.props',
                    'payload.message',
                ],
                ignoredPaths: [/^dialogs\.\d+\.(component|props)$/, /^notifications\.\d+\.message$/],
            },
        }),
    });
}

export type AppDispatch = ReturnType<typeof createAppStore>['dispatch'];
export type AppThunk = ThunkAction<void, RootState, ThunkServices, UnknownAction>;
