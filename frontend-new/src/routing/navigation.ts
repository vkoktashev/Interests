import {useCallback} from 'react';
import {generatePath, useNavigate} from 'react-router';
import {routePaths} from './paths';

type TParam = string | number | boolean | null | undefined;
export type TRouteParams = Record<string, TParam | TParam[]>;

export function getRouteHref(routeId: string, params: TRouteParams = {}, includeQuery = false): string | undefined {
    const pattern = routePaths[routeId as keyof typeof routePaths];
    if (typeof pattern !== 'string') {
        return undefined;
    }

    const pathParams: Record<string, string> = {};
    const query = new URLSearchParams();
    const keys = new Set(Array.from(pattern.matchAll(/:(\w+)/g), match => match[1]));
    Object.entries(params || {}).forEach(([key, value]) => {
        if (keys.has(key)) {
            if (value != null && !Array.isArray(value)) {
                pathParams[key] = String(value);
            }
        } else if (includeQuery) {
            (Array.isArray(value) ? value : [value]).forEach(item => {
                if (item != null) {
                    query.append(key, String(item));
                }
            });
        }
    });

    if (Array.from(keys).some(key => !pathParams[key])) {
        return undefined;
    }
    const generated = generatePath(pattern, pathParams);
    const pathname = pattern !== '/' && pattern.endsWith('/') ? generated + '/' : generated;
    const search = query.toString();
    return search ? pathname + '?' + search : pathname;
}

export function useGoToRoute() {
    const navigate = useNavigate();
    return useCallback((routeId: string, params?: TRouteParams, replace = false, includeQuery = false) => {
        const path = getRouteHref(routeId, params, includeQuery);
        if (path) {
            navigate(path, {replace});
        }
    }, [navigate]);
}
