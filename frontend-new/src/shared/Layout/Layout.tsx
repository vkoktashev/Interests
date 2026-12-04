import React, {useEffect, useRef} from 'react';
import {Outlet, useLocation, useMatches, useSearchParams} from 'react-router';
import {QueryParamProvider} from 'use-query-params';

import {useBem} from 'application/hooks';
import {Button} from 'ui/form';
import Notifications from 'ui/Notifications/Notifications';
import ModalPortal from 'ui/Modal/ModalPortal';
import useSessionInitialization from 'hooks/useSessionInitialization';
import {useNavigationGuard} from 'hooks/useUnsavedChanges';
import QueryAdapter from 'routing/QueryAdapter';
import {ROUTE_SEARCH} from 'routing/paths';

import Footer from '../app/Footer';
import Navbar from '../app/Navbar';
import Sidebar from '../app/Sidebar';
import './Layout.scss';

const APP_TITLE = 'Interests';

function getDocumentTitle(routeId: string, title: string, query: string, pathname: string): string {
    if (pathname === '/') {
        return APP_TITLE;
    }

    const routeTitle = (title || APP_TITLE).trim();
    const pageTitle = routeTitle.includes(APP_TITLE) ? routeTitle : routeTitle + ' - ' + APP_TITLE;
    const searchQuery = query?.trim();
    return routeId === ROUTE_SEARCH && searchQuery ? searchQuery + ' - ' + pageTitle : pageTitle;
}

export default function Layout() {
    const bem = useBem('Layout');
    const matches = useMatches();
    const route = matches[matches.length - 1];
    const routeId = route?.id;
    const previousRouteId = useRef(routeId);
    const [searchParams] = useSearchParams();
    const {pathname} = useLocation();
    const routeTitle = (route?.handle as {title?: string,})?.title;
    const documentTitle = getDocumentTitle(routeId, routeTitle, searchParams.get('query'), pathname);
    const {initialized, hasError, retry} = useSessionInitialization();

    useNavigationGuard();

    useEffect(() => {
        document.title = documentTitle;
    }, [documentTitle]);

    useEffect(() => {
        if (previousRouteId.current !== routeId) {
            previousRouteId.current = routeId;
            window.scrollTo(0, 0);
        }
    }, [routeId]);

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
            <Navbar className={bem.element('header')} />
            <Sidebar className={bem.element('sidebar')} />
            <QueryParamProvider adapter={QueryAdapter}>
                <div className={bem.element('content')}>
                    <Notifications />
                    {connectionError}
                    <Outlet />
                    <ModalPortal />
                </div>
            </QueryParamProvider>
            <Footer className={bem.element('footer')} />
        </div>
    );
}
