import {configureStore, createListenerMiddleware, isAnyOf} from '@reduxjs/toolkit';
import type {ThunkAction, UnknownAction} from '@reduxjs/toolkit';

import type HttpComponent from 'components/HttpComponent';
import rootReducer from 'reducers';
import type {RootState} from 'reducers';
import {reInit, setUser} from 'reducers/auth';

import {appApi} from './api';

interface ThunkServices {
    http: HttpComponent,
}

export function createAppStore(services: ThunkServices) {
    let activeSessionId = services.http.getSessionId();
    const sessionListener = createListenerMiddleware();
    sessionListener.startListening({
        matcher: isAnyOf(reInit, setUser),
        effect: (_, {dispatch}) => {
            const sessionId = services.http.getSessionId();
            if (sessionId === activeSessionId) {
                return;
            }
            activeSessionId = sessionId;
            dispatch(appApi.util.getRunningQueriesThunk()).forEach(request => request.abort());
            dispatch(appApi.util.getRunningMutationsThunk()).forEach(request => request.abort());
            dispatch(appApi.util.resetApiState());
        },
    });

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
        }).prepend(sessionListener.middleware).concat(appApi.middleware),
    });
}

export type AppDispatch = ReturnType<typeof createAppStore>['dispatch'];
export type AppThunk = ThunkAction<void, RootState, ThunkServices, UnknownAction>;
