import {useCallback, useEffect} from 'react';
import axios from 'axios';

import {useComponents, useDispatch, useSelector} from 'application/hooks';
import {isSessionExpiredError} from 'components/HttpComponent';
import {failInitialization, getInitialization, getInitializeCounter, reInit, setUser} from 'reducers/auth';
import type {IAuthUser} from 'reducers/auth';

const INIT_TIMEOUT_MS = 10000;

export default function useSessionInitialization() {
    const {http} = useComponents();
    const dispatch = useDispatch();
    const initializeCounter = useSelector(getInitializeCounter);
    const initialization = useSelector(getInitialization);

    const retry = useCallback(() => dispatch(reInit()), [dispatch]);

    useEffect(() => http.subscribeToSessionChanges(retry), [http, retry]);

    useEffect(() => {
        const sessionId = http.getSessionId();
        if (!sessionId) {
            dispatch(setUser(null));
            return undefined;
        }
        const request = axios.CancelToken.source();
        let active = true;

        http.post('/init', {}, {
            cancelToken: request.token,
            timeout: INIT_TIMEOUT_MS,
        })
            .then((result: {user?: IAuthUser,}) => {
                if (!result?.user?.id) {
                    throw new Error('Invalid session initialization response');
                }
                if (active && sessionId === http.getSessionId()) {
                    dispatch(setUser(result.user));
                }
            })
            .catch(error => {
                if (active && sessionId === http.getSessionId() && !isSessionExpiredError(error) && !axios.isCancel(error)) {
                    dispatch(failInitialization());
                }
            });

        return () => {
            active = false;
            request.cancel();
        };
    }, [dispatch, http, initializeCounter]);

    useEffect(() => {
        if (initialization !== 'error') {
            return undefined;
        }
        window.addEventListener('online', retry);
        return () => window.removeEventListener('online', retry);
    }, [initialization, retry]);

    return {initialization, retry};
}
