import React, {useEffect, useLayoutEffect, useRef} from 'react';
import {Outlet, useLocation, useMatches, useNavigation, useSearchParams} from 'react-router';
import {QueryParamProvider} from 'use-query-params';

import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {Button} from 'ui/form';
import ModalPortal from 'ui/Modal/ModalPortal';
import {PageSkeleton} from 'ui/Skeleton/Skeleton';
import RequestState from 'ui/RequestState/RequestState';
import useSessionInitialization from 'hooks/useSessionInitialization';
import {useNavigationGuard} from 'hooks/useUnsavedChanges';
import QueryAdapter from 'routing/QueryAdapter';
import {ROUTE_SEARCH, ROUTE_USER} from 'routing/paths';

import TitleContextMenu from '../TitleContextMenu/TitleContextMenu';
import Footer from '../app/Footer';
import Navigation from '../app/Navigation';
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
    const [searchParams] = useSearchParams();
    const {pathname} = useLocation();
    const previousPathname = useRef(pathname);
    const layoutRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const navigation = useNavigation();
    const leaving = navigation.location && navigation.location.pathname !== pathname;
    const handle = route?.handle as {title?: string, waitForSession?: boolean,};
    const documentTitle = getDocumentTitle(routeId, handle?.title, searchParams.get('query'), pathname);
    const {initialization, retry} = useSessionInitialization();

    const background = useSelector(state => getUser(state)?.backdrop_path);

    useNavigationGuard();

    useEffect(() => {
        document.title = documentTitle;
    }, [documentTitle]);

    useLayoutEffect(() => {
        if (previousPathname.current === pathname) return;
        previousPathname.current = pathname;
        layoutRef.current?.scrollTo({top: 0, behavior: 'instant'});

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        // A transform here would make fixed page backdrops scroll with the content.
        const animation = contentRef.current?.animate(
            [{opacity: .3, top: '6px'}, {opacity: 1, top: '0px'}],
            {duration: 240, easing: 'cubic-bezier(.22, .75, .25, 1)'},
        );
        return () => animation?.cancel();
    }, [pathname]);

    const sessionError = 'Не удалось проверить сессию.';
    const waitsForSession = handle?.waitForSession && initialization !== 'ready';
    const connectionError = initialization === 'error' && !waitsForSession && (
        <div
            className={bem.element('connection-error')}
            role='alert'
        >
            <span>{sessionError}</span>
            <Button
                label={__('Повторить')}
                onClick={retry}
            />
        </div>
    );

    return (
        <div
            ref={layoutRef}
            className={bem.block()}
        >
            {routeId !== ROUTE_USER && background && (
                <div
                    aria-hidden
                    className={bem.element('background')}
                    style={{backgroundImage: `url("${background}")`}}
                />
            )}
            <TitleContextMenu />
            <Navigation scrollRef={layoutRef} />
            <QueryParamProvider adapter={QueryAdapter}>
                <div
                    ref={contentRef}
                    className={bem.element('content', {leaving})}
                    aria-busy={navigation.state !== 'idle'}
                >
                    {connectionError}
                    {waitsForSession ? (
                        initialization === 'error' ? (
                            <RequestState status='error' message={sessionError} onRetry={retry} />
                        ) : <PageSkeleton />
                    ) : <Outlet />}
                    <ModalPortal />
                </div>
            </QueryParamProvider>
            <Footer
                className={bem.element('footer')}
                onScrollTop={() => layoutRef.current?.scrollTo({
                    top: 0,
                    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                })}
            />
        </div>
    );
}
