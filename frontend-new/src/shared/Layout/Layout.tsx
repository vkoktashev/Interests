import * as React from 'react';

import {useBem, useSelector, useTheme} from '@steroidsjs/core/hooks';
import {getRoute, getRouteParams} from '@steroidsjs/core/reducers/router';

import {Button} from '@steroidsjs/core/ui/form';
import {Notifications} from '@steroidsjs/core/ui/layout';
import Portal from '@steroidsjs/core/ui/layout/Portal';
import ModalPortal from '@steroidsjs/core/ui/modal/ModalPortal';

import './Layout.scss';
import {QueryParamProvider} from 'use-query-params';
import {ReactRouter5Adapter} from 'use-query-params/adapters/react-router-5';
import useSessionInitialization from 'hooks/useSessionInitialization';
import Footer from '../app/Footer';
import Navbar from '../app/Navbar';
import Sidebar from '../app/Sidebar';

const APP_TITLE = 'Interests';
const ROOT_PATH = '/';
const ROUTE_SEARCH = 'search';

function decodeTitleParam(value: unknown): string {
    if (!value) {
        return '';
    }

    const rawValue = String(value).replace(/\+/g, ' ');
    try {
        return decodeURIComponent(rawValue).trim();
    } catch {
        return rawValue.trim();
    }
}

function withAppTitle(title: string): string {
    if (!title || title === APP_TITLE || title.includes(APP_TITLE)) {
        return title || APP_TITLE;
    }

    return `${title} - ${APP_TITLE}`;
}

function getDocumentTitle(route: any, routeParams: Record<string, unknown>, routePathname: string): string {
    if (routePathname === ROOT_PATH) {
        return APP_TITLE;
    }

    const routeTitle = String(route?.title || APP_TITLE).trim();

    if (route?.id === ROUTE_SEARCH) {
        const query = decodeTitleParam(routeParams?.query);
        if (query) {
            return `${query} - ${withAppTitle(routeTitle)}`;
        }
    }

    return withAppTitle(routeTitle);
}

export default function Layout(props: React.PropsWithChildren<any>) {
    const bem = useBem('Layout');
    const {setTheme} = useTheme();
    const route = useSelector(getRoute);
    const routeParams = useSelector(getRouteParams) || {};
    const routePathname = useSelector(state => state.router?.location?.pathname || '');
    const documentTitle = getDocumentTitle(route, routeParams, routePathname);

    setTheme('dark');

    const {initialized, hasError, retry} = useSessionInitialization();

    React.useEffect(() => {
        document.title = documentTitle;
    }, [documentTitle, routePathname]);

    const connectionError = hasError && (
        <div
            className={bem.element('connection-error')}
            role='alert'
        >
            <span>{__('Не удалось подключиться к серверу.')}</span>
            <Button
                label={__('Повторить')}
                onClick={retry}
            />
        </div>
    );

    if (!initialized) {
        return connectionError || null;
    }

    return (
        <div className={bem.block()}>
            <ModalPortal />
            <Navbar className={bem.element('header')} />
            <Sidebar className={bem.element('sidebar')} />
            <QueryParamProvider adapter={ReactRouter5Adapter}>
                <div className={bem.element('content')}>
                    <Notifications />
                    {connectionError}
                    {props.children}
                    {
                        process.env.IS_SSR
                            ? null
                            : <Portal />
                    }
                </div>
            </QueryParamProvider>
            <Footer className={bem.element('footer')} />
        </div>
    );
}
