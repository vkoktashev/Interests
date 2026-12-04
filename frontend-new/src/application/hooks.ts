import {useId} from 'react';
import {shallowEqual, useDispatch as useReduxDispatch, useSelector as useReduxSelector} from 'react-redux';
import type {RootState} from 'reducers';

import {useComponents} from './services';
import type {AppDispatch} from './store';

export {useComponents};
export {default as useFetch} from 'hooks/useFetch';
export {default as useBem} from 'hooks/useBem';

export function useUniqueId(prefix: string) {
    return prefix + useId();
}

export function useSelector<T>(selector: (state: RootState) => T): T {
    return useReduxSelector(selector, shallowEqual);
}

export const useDispatch = useReduxDispatch.withTypes<AppDispatch>();
