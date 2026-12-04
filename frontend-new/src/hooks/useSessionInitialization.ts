import {useCallback, useEffect, useState} from 'react';
import {useComponents, useDispatch, useSelector} from 'application/hooks';
import {getInitializeCounter, isInitialized, reInit, setUser} from 'reducers/auth';
import type {IAuthUser} from 'reducers/auth';
import axios from 'axios';

import {isSessionExpiredError} from 'components/HttpComponent';

const INIT_TIMEOUT_MS = 10000;

export default function useSessionInitialization() {
    const {http} = useComponents();
    const dispatch = useDispatch();
    const initializeCounter = useSelector(getInitializeCounter);
    const initialized = useSelector(isInitialized);
    const [hasError, setHasError] = useState(false);

    const retry = useCallback(() => dispatch(reInit()), [dispatch]);

    useEffect(() => http.subscribeToSessionChanges(() => {
        dispatch(setUser(null));
        retry();
    }), [dispatch, http, retry]);

    useEffect(() => {
        const sessionId = http.getSessionId();
        const request = axios.CancelToken.source();
        let active = true;
        setHasError(false);

        http.post('/init', {}, {
            cancelToken: request.token,
            timeout: INIT_TIMEOUT_MS,
        })
            .then((result: {user?: IAuthUser,}) => {
                if (!result || typeof result !== 'object' || (sessionId && !result.user?.id)) {
                    throw new Error('Invalid session initialization response');
                }
                if (active && sessionId === http.getSessionId()) {
                    dispatch(setUser(result.user ?? null));
                }
            })
            .catch(error => {
                if (active && sessionId === http.getSessionId() && !isSessionExpiredError(error) && !axios.isCancel(error)) {
                    setHasError(true);
                }
            });

        return () => {
            active = false;
            request.cancel();
        };
    }, [dispatch, http, initializeCounter]);

    useEffect(() => {
        if (!hasError) {
            return undefined;
        }
        window.addEventListener('online', retry);
        return () => window.removeEventListener('online', retry);
    }, [hasError, retry]);

    return {initialized,
        hasError,
        retry};
}
