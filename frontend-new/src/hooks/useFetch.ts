import {useCallback, useEffect, useRef, useState} from 'react';
import axios, {AxiosError, CancelTokenSource} from 'axios';
import {useComponents} from 'application/services';

interface IFetchConfig {
    url: string,
    method?: string,
    params?: Record<string, unknown>,
}

interface IFetchState<T> {
    config: IFetchConfig | null,
    data: T | null,
    axiosError: AxiosError | Error | null,
    isLoading: boolean,
}

function emptyFetch<T>(config: IFetchConfig | null): IFetchState<T> {
    return {config,
        data: null,
        axiosError: null,
        isLoading: !!config};
}

export default function useFetch<T = any>(rawConfig?: IFetchConfig | false | '' | 0 | null) {
    const {http} = useComponents();
    const config = rawConfig || null;
    const [state, setState] = useState<IFetchState<T>>(() => emptyFetch(config));
    const active = useRef<CancelTokenSource | null>(null);

    const fetch = useCallback(async () => {
        active.current?.cancel();
        if (!config) {
            active.current = null;
            return;
        }

        const source = axios.CancelToken.source();
        active.current = source;
        setState(emptyFetch(config));
        try {
            const response = await http.send(config.method || 'get', config.url, config.params, {cancelToken: source.token});
            if (active.current === source) {
                setState({config,
                    data: response.data,
                    axiosError: null,
                    isLoading: false});
            }
        } catch (error) {
            if (active.current === source) {
                setState({config,
                    data: null,
                    axiosError: axios.isCancel(error) ? null : error,
                    isLoading: false});
            }
        }
    }, [config, http]);

    useEffect(() => {
        fetch();
        return () => {
            active.current?.cancel();
            active.current = null;
        };
    }, [fetch]);

    return {...(state.config === config ? state : emptyFetch<T>(config)),
        fetch};
}
