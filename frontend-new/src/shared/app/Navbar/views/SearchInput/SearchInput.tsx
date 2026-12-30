import React, {useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {skipToken} from '@reduxjs/toolkit/query';
import {LuArrowLeft, LuArrowRight, LuDatabase, LuSearch, LuX} from 'react-icons/lu';
import {MdLiveTv, MdLocalMovies, MdPerson, MdVideogameAsset} from 'react-icons/md';
import type {IconType} from 'react-icons';
import {Link} from 'react-router';

import {useBem, useSelector} from 'application/hooks';
import useDebouncedValue from 'hooks/useDebouncedValue';
import {getUser} from 'reducers/auth';
import {getRouteHref, useGoToRoute} from 'routing/navigation';
import {ROUTE_PERSON, ROUTE_SEARCH} from 'routing/paths';
import {SEARCH_CATEGORY_SLUGS} from 'routes/SearchPage/views/searchTypes';
import type {TCatalogSearchCategory} from 'routes/SearchPage/views/searchTypes';

import StatusBadge from '../../../../StatusBadge';
import {getGameReleaseStatusBadge, getUserStatusBadge} from '../../../../mediaStatus';
import type {IMediaStatusBadge} from '../../../../mediaStatus';
import {useQuickPeopleSearchQuery, useQuickSearchQuery} from './quickSearchApi';
import type {IQuickSearchHints} from './quickSearchApi';
import './search-input.scss';

interface ISearchInputProps {
	isMobile: boolean;
	triggerClassName?: string;
	active?: boolean;
}

interface IQuickSearchSection {
	title: TCatalogSearchCategory;
	Icon: IconType;
	items: {
		href: string;
		title: string;
		poster?: string;
		year?: string;
		status?: IMediaStatusBadge;
		releaseStatus?: IMediaStatusBadge;
	}[];
}

const DEBOUNCE_MS = 260;
const EMPTY_HINTS: IQuickSearchHints = {games: [], movies: [], shows: []};

function getReleaseYear(date?: string, displayDate?: string) {
	return (displayDate || date || '').match(/\d{4}/)?.[0] || '';
}

export function SearchInput({isMobile, triggerClassName, active}: ISearchInputProps) {
	const bem = useBem('search-input');
	const searchId = useId();
	const formRef = useRef<HTMLFormElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const resultsRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);

	const goToRoute = useGoToRoute();
	const isAuthenticated = useSelector(state => Boolean(getUser(state)));
	const [query, setQuery] = useState('');
	const [isOpen, setIsOpen] = useState(false);
	const normalizedQuery = query.trim();
	const debouncedQuery = useDebouncedValue(normalizedQuery, DEBOUNCE_MS);
	const isDebouncing = normalizedQuery !== debouncedQuery;
	const queryArg = isOpen && normalizedQuery && !isDebouncing ? debouncedQuery : skipToken;
	const {currentData: hints = EMPTY_HINTS, isFetching, isError} = useQuickSearchQuery(
		queryArg,
		{refetchOnMountOrArgChange: isAuthenticated},
	);
	const {currentData: people = [], isFetching: isFetchingPeople, isError: isPeopleError} = useQuickPeopleSearchQuery(queryArg);
	const isLoading = isDebouncing || isFetching || isFetchingPeople;
	const [previous, setPrevious] = useState<IQuickSearchSection[]>([]);
	const visibleLimit = isMobile ? 3 : 5;

	useEffect(() => {
		if (!isOpen || isMobile) {
			return;
		}
		const closeOnOutsideClick = (event: PointerEvent) => {
			if (!formRef.current?.contains(event.target as Node)) {
				setPrevious([]);
				setIsOpen(false);
			}
		};
		document.addEventListener('pointerdown', closeOnOutsideClick);
		return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
	}, [isOpen, isMobile]);

	useEffect(() => {
		const viewport = window.visualViewport;
		const dialog = dialogRef.current;
		if (!isOpen || !dialog || !viewport) {
			return;
		}
		const fitDialog = () => {
			dialog.style.setProperty('--search-viewport-height', `${viewport.height}px`);
			dialog.style.setProperty('--search-viewport-top', `${viewport.offsetTop}px`);
		};
		fitDialog();
		viewport.addEventListener('resize', fitDialog);
		viewport.addEventListener('scroll', fitDialog);
		return () => {
			viewport.removeEventListener('resize', fitDialog);
			viewport.removeEventListener('scroll', fitDialog);
		};
	}, [isOpen]);

	useLayoutEffect(() => {
		const results = resultsRef.current;
		const content = contentRef.current;
		if (!isOpen || !results || !content) return;

		const observer = new ResizeObserver(() => {
			results.style.height = `${content.offsetHeight}px`;
		});
		observer.observe(content, {box: 'border-box'});
		return () => observer.disconnect();
	}, [isOpen]);

	const sections: IQuickSearchSection[] = [
		{
			title: 'Игры' as const,
			Icon: MdVideogameAsset,
			items: hints.games.slice(0, visibleLimit).map(hint => ({
				href: `/game/${hint.slug}`,
				title: hint.name,
				poster: hint.poster_path?.replace('/t_cover_big/', '/t_cover_small/'),
				year: getReleaseYear(hint.release_date, hint.release_date_display),
				status: getUserStatusBadge('game', hint.user_status),
				releaseStatus: getGameReleaseStatusBadge(hint.game_status),
			})),
		},
		...([
			{title: 'Фильмы', Icon: MdLocalMovies, type: 'movie', hints: hints.movies},
			{title: 'Сериалы', Icon: MdLiveTv, type: 'show', hints: hints.shows},
		] as const).map(section => ({
			title: section.title,
			Icon: section.Icon,
			items: section.hints.slice(0, visibleLimit).map(hint => ({
				href: `/${section.type}/${hint.tmdb_id}`,
				title: hint.tmdb_name,
				poster: hint.tmdb_poster_path?.replace('/w600_and_h900_bestv2/', '/w220_and_h330_face/'),
				year: getReleaseYear(hint.tmdb_release_date),
				status: getUserStatusBadge(section.type, hint.user_status),
				releaseStatus: null,
			})),
		})),
		{
			title: 'Люди' as const,
			Icon: MdPerson,
			items: people.slice(0, visibleLimit).map(person => ({
				href: getRouteHref(ROUTE_PERSON, {personId: person.id}),
				title: person.name,
				poster: person.profile_path,
			})),
		},
	].filter(section => section.items.length > 0);

	// An empty response from one source shouldn't collapse the list while the other is loading.
	const stale = isLoading && !sections.length && previous.length > 0;
	const visibleSections = stale ? previous : sections;

	const openMobileSearch = () => {
		dialogRef.current?.showModal();
		inputRef.current?.focus();
		setIsOpen(true);
	};

	const closeSearch = () => {
		setPrevious([]);
		dialogRef.current?.close();
		setIsOpen(false);
	};

	const finishSearch = () => {
		setQuery('');
		if (!isMobile) {
			inputRef.current?.blur();
		}
		closeSearch();
	};

	const handleResultLinkClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
		if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
			finishSearch();
		}
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
		if (event.nativeEvent.isComposing) {
			return;
		}
		if (event.key === 'Escape' && !isMobile && isOpen) {
			event.preventDefault();
			inputRef.current?.focus();
			closeSearch();
			return;
		}
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
			return;
		}
		const links = stale ? [] : Array.from(resultsRef.current?.querySelectorAll<HTMLAnchorElement>('li > a') ?? []);
		const focusedLink = links.findIndex(link => link === event.target);
		if (event.target !== inputRef.current && focusedLink === -1) {
			return;
		}
		if (!isOpen && event.target === inputRef.current) {
			event.preventDefault();
			setIsOpen(true);
			return;
		}
		if (!links.length) {
			return;
		}
		event.preventDefault();
		const down = event.key === 'ArrowDown';
		const nextIndex = focusedLink === -1 ? (down ? 0 : links.length - 1) : focusedLink + (down ? 1 : -1);
		(links[nextIndex] ?? inputRef.current)?.focus();
	};

	const form = (
		<form
			ref={formRef}
			role='search'
			aria-label='Быстрый поиск'
			className={bem.element('form', {mobile: isMobile})}
			onBlur={event => {
				if (!isMobile && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
					closeSearch();
				}
			}}
			onSubmit={event => {
				event.preventDefault();
				finishSearch();
				goToRoute(ROUTE_SEARCH, {query: normalizedQuery || undefined}, false, true);
			}}
		>
			<div className={bem.element('field')}>
				<LuSearch className={bem.element('field-icon')} aria-hidden='true' />
				<input
					ref={inputRef}
					type='search'
					enterKeyHint='search'
					autoComplete='off'
					autoCorrect='off'
					autoCapitalize='none'
					spellCheck={false}
					aria-label='Название или имя'
					aria-describedby={isOpen ? `${searchId}-scope` : undefined}
					placeholder='Название или имя'
					className={bem.element('input')}
					value={query}
					onFocus={() => setIsOpen(true)}
					onClick={() => setIsOpen(true)}
					onKeyDown={handleKeyDown}
					onChange={event => {
						if (!event.target.value.trim()) {
							setPrevious([]);
						} else if (!stale) {
							setPrevious(sections);
						}
						setQuery(event.target.value);
						setIsOpen(true);
					}}
				/>
				{query && (
					<button
						type='button'
						className={bem.element('clear')}
						aria-label='Очистить запрос'
						onKeyDown={handleKeyDown}
						onClick={() => {
							setPrevious([]);
							setQuery('');
							inputRef.current?.focus();
						}}
					>
						<LuX aria-hidden='true' />
					</button>
				)}
			</div>
			{isOpen && (
				<div className={bem.element('panel')}>
					<div className={bem.element('scope')}>
						<span className={bem.element('scope-label')} id={`${searchId}-scope`}>
							<LuDatabase aria-hidden='true' />
							Локальная база
						</span>
						<button type='submit' className={bem.element('full-search')} onKeyDown={handleKeyDown}>
							Полный поиск
							<LuArrowRight aria-hidden='true' />
						</button>
					</div>
					<div ref={resultsRef} className={bem.element('results')} aria-busy={isLoading}>
						<div ref={contentRef} className={bem.element('results-content')} inert={stale}>
							{normalizedQuery && visibleSections.length === 0 && (
								<p role='status' className={bem.element('message')}>
									{isLoading ? 'Ищем в локальной базе…' : isError || isPeopleError
										? 'Не удалось загрузить подсказки.'
										: 'В локальной базе ничего не найдено.'}
								</p>
							)}
							{normalizedQuery && visibleSections.map(({title, Icon, items}) => (
								<section key={title} className={bem.element('section')} aria-label={title}>
									<h3 className={bem.element('section-title')}>
										<Link
											to={getRouteHref(ROUTE_SEARCH, {query: normalizedQuery, category: SEARCH_CATEGORY_SLUGS[title]}, true)}
											className={bem.element('section-link')}
											aria-label={`${title} — полный поиск`}
											onKeyDown={handleKeyDown}
											onClick={handleResultLinkClick}
										>
											<Icon aria-hidden='true' />
											{title}
											<LuArrowRight className={bem.element('section-arrow')} aria-hidden='true' />
										</Link>
									</h3>
									<ul>
										{items.map(item => (
											<li key={item.href}>
												<Link
													to={item.href}
													className={bem.element('hint')}
													onKeyDown={handleKeyDown}
													onClick={handleResultLinkClick}
												>
													<span className={bem.element('cover')} aria-hidden='true'>
														<Icon />
														{item.poster && (
															<img
																src={item.poster}
																alt=''
																loading='lazy'
																onError={event => {event.currentTarget.hidden = true;}}
															/>
														)}
													</span>
													<span className={bem.element('hint-copy')}>
														<span className={bem.element('hint-title')}>{item.title}</span>
														{(item.year || item.status || item.releaseStatus) && (
															<span className={bem.element('hint-meta')}>
																{item.year && <span>{item.year}</span>}
																{[item.status, item.releaseStatus].map((badge, index) => badge && (
																	<StatusBadge key={index} label={badge.label} tone={badge.tone} size='sm' />
																))}
															</span>
														)}
													</span>
													<LuArrowRight className={bem.element('hint-arrow')} aria-hidden='true' />
												</Link>
											</li>
										))}
									</ul>
								</section>
							))}
						</div>
					</div>
				</div>
			)}
		</form>
	);

	if (!isMobile) {
		return form;
	}

	return (
		<>
			<button
				type='button'
				className={triggerClassName}
				aria-current={active ? 'page' : undefined}
				aria-label='Открыть быстрый поиск'
				aria-haspopup='dialog'
				aria-controls={searchId}
				onClick={openMobileSearch}
			>
				<LuSearch aria-hidden='true' />
				Поиск
			</button>
			<dialog
				ref={dialogRef}
				className={bem.element('dialog')}
				id={searchId}
				aria-labelledby={`${searchId}-title`}
				onCancel={event => {
					event.preventDefault();
					closeSearch();
				}}
			>
				<header className={bem.element('dialog-header')}>
					<button
						type='button'
						className={bem.element('back')}
						aria-label='Закрыть быстрый поиск'
						onClick={closeSearch}
					>
						<LuArrowLeft aria-hidden='true' />
					</button>
					<h2 id={`${searchId}-title`}>Быстрый поиск</h2>
				</header>
				{form}
			</dialog>
		</>
	);
}

export default SearchInput;
