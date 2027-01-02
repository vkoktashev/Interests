import {useEffect, useState} from 'react';
import {matchPath, useLocation} from 'react-router';

import {ROUTE_GAME, ROUTE_MOVIE, ROUTE_SHOW, ROUTE_SHOW_EPISODE, ROUTE_SHOW_SEASON, routePaths} from 'routing/paths';
import type {ITitleTarget} from 'api/mediaApi';

export interface TitleContext {
	link: HTMLAnchorElement;
	target: ITitleTarget;
	href: string;
	touch: boolean;
	x: number;
	y: number;
}

function resolveTitle(element: EventTarget | null, x: number, y: number, touch: boolean): TitleContext | null {
	if (!(element instanceof Element) || element.closest('button, input, textarea, [contenteditable=true], [data-title-menu]')) {
		return null;
	}
	const link = element.closest<HTMLAnchorElement>('a[href]');
	if (!link || link.origin !== location.origin || link.hasAttribute('download')) {
		return null;
	}
	const {pathname, href} = link;
	const game = matchPath(routePaths[ROUTE_GAME], pathname);
	const movie = matchPath(routePaths[ROUTE_MOVIE], pathname);
	const show = matchPath(routePaths[ROUTE_SHOW], pathname)
		|| matchPath(routePaths[ROUTE_SHOW_SEASON], pathname)
		|| matchPath(routePaths[ROUTE_SHOW_EPISODE], pathname);
	const id = game?.params.gameId || movie?.params.movieId || show?.params.showId;
	if (!id || (game ? !/^[\w-]+$/.test(id) : !/^\d+$/.test(id))) {
		return null;
	}
	if (!x && !y) {
		const rect = link.getBoundingClientRect();
		x = rect.left;
		y = rect.bottom;
	}
	return {link, href, x, y, touch, target: {type: game ? 'game' : movie ? 'movie' : 'show', id}};
}

// Title links also appear in portals, quick search and dynamically loaded lists.
export default function useTitleContext() {
	const [context, setContext] = useState<(TitleContext & {key: number}) | null>(null);
	const location = useLocation();

	useEffect(() => {
		setContext(null);
		let press: {pointerId: number, title: TitleContext, timer: number} | undefined;
		let held: HTMLAnchorElement | undefined;
		let sequence = 0;

		function openMenu(title: TitleContext) {
			setContext({...title, key: ++sequence});
			if (title.touch) {navigator.vibrate?.(12);}
		}

		function cancelPress() {
			window.clearTimeout(press?.timer);
			press = undefined;
		}

		function onPointerDown(event: PointerEvent) {
			cancelPress();
			held = undefined;
			if (event.pointerType !== 'touch' || !event.isPrimary) {return;}
			const title = resolveTitle(event.target, event.clientX, event.clientY, true);
			if (!title) {return;}
			const timer = window.setTimeout(() => {
				press = undefined;
				if (!title.link.isConnected) {return;}
				held = title.link;
				openMenu(title);
			}, 500);
			press = {pointerId: event.pointerId, title, timer};
		}

		function onPointerMove(event: PointerEvent) {
			if (press?.pointerId !== event.pointerId) {return;}
			const {x, y} = press.title;
			if (Math.hypot(event.clientX - x, event.clientY - y) > 10) {cancelPress();}
		}

		function onContextMenu(event: MouseEvent) {
			const touch = Boolean(press) || (event instanceof PointerEvent && event.pointerType === 'touch');
			const title = resolveTitle(event.target, event.clientX, event.clientY, touch);
			if (!title || (event.shiftKey && event.button === 2)) {return;}
			event.preventDefault();
			// Some browsers also fire contextmenu during the same long press.
			if (held === title.link) {return;}
			if (touch) {held = title.link;}
			cancelPress();
			openMenu(title);
		}

		function onClick(event: MouseEvent) {
			if (held && event.target instanceof Node && held.contains(event.target) && event.detail) {
				event.preventDefault();
				event.stopPropagation();
			}
			held = undefined;
		}

		// Prevent the compatibility mouse events from moving focus back to the
		// link and dismissing the menu when the finger is lifted.
		function onTouchEnd(event: TouchEvent) {
			if (held && event.cancelable) {event.preventDefault();}
		}

		const controller = new AbortController();
		const options = {capture: true, signal: controller.signal};
		document.addEventListener('contextmenu', onContextMenu, options);
		document.addEventListener('pointerdown', onPointerDown, options);
		document.addEventListener('pointermove', onPointerMove, options);
		document.addEventListener('pointerup', cancelPress, options);
		document.addEventListener('pointercancel', cancelPress, options);
		document.addEventListener('scroll', cancelPress, options);
		document.addEventListener('touchend', onTouchEnd, {...options, passive: false});
		document.addEventListener('click', onClick, options);
		window.addEventListener('blur', cancelPress, options);
		return () => {
			cancelPress();
			controller.abort();
		};
	}, [location]);

	return {context, close: () => setContext(active => active === context ? null : active)};
}
