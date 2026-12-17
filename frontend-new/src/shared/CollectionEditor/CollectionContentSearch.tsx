import {skipToken} from '@reduxjs/toolkit/query';
import {useCollectionContentSearchQuery} from 'api/collectionsApi';
import type {ICollectionSearchItem, ICollectionSearchResults} from 'api/collectionsApi';
import useDebouncedValue from 'hooks/useDebouncedValue';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {LuPlus, LuSearch, LuX} from 'react-icons/lu';
import {MdLiveTv, MdLocalMovies, MdVideogameAsset} from 'react-icons/md';
import {useBem} from 'application/hooks';
import StatusBadge from '../StatusBadge';
import {getGameReleaseStatusBadge} from '../mediaStatus';

import type {ICollectionEditableItem} from '../CollectionItemsEditor';
import './collection-content-search.scss';

interface ICollectionContentSearchProps {
	selectedItems: ICollectionEditableItem[];
	disabled?: boolean;
	onAdd: (item: ICollectionEditableItem) => void | Promise<void>;
}

const EMPTY_RESULTS: ICollectionSearchResults = {games: [], movies: [], shows: []};
const SEARCH_SECTIONS = [
	{key: 'games', title: 'Игры', icon: <MdVideogameAsset />},
	{key: 'movies', title: 'Фильмы', icon: <MdLocalMovies />},
	{key: 'shows', title: 'Сериалы', icon: <MdLiveTv />},
] as const;
const DEBOUNCE_MS = 250;

function CollectionContentSearch(props: ICollectionContentSearchProps) {
	const bem = useBem('collection-content-search');
	const [query, setQuery] = useState('');
	const [isFocused, setFocused] = useState(false);
	const [addingItemKey, setAddingItemKey] = useState('');
	const [activeIndex, setActiveIndex] = useState(-1);
	const blurTimeoutRef = useRef<number | null>(null);
	const normalizedQuery = query.trim();
	const debouncedQuery = useDebouncedValue(normalizedQuery, DEBOUNCE_MS);
	const isDebouncing = normalizedQuery !== debouncedQuery;
	const {currentData: results = EMPTY_RESULTS, isFetching, isError} = useCollectionContentSearchQuery(
		isFocused && normalizedQuery && !isDebouncing ? debouncedQuery : skipToken,
	);
	const isLoading = isDebouncing || isFetching;
	const selectedKeys = useMemo(() => new Set(
		props.selectedItems.map(item => `${item.type}-${item.order_id}`),
	), [props.selectedItems]);
	const sections = useMemo(() => SEARCH_SECTIONS.map(section => ({
		...section,
		items: results[section.key].filter(item => !selectedKeys.has(`${item.type}-${item.object_id}`)),
	})), [results, selectedKeys]);
	const selectableItems = useMemo(
		() => sections.flatMap(section => section.items),
		[sections],
	);


	useEffect(() => () => {
		if (blurTimeoutRef.current) {
			window.clearTimeout(blurTimeoutRef.current);
		}
	}, []);

	useEffect(() => setActiveIndex(-1), [normalizedQuery, results]);

	const addItem = useCallback(async (item: ICollectionSearchItem) => {
		if (addingItemKey || props.disabled) {
			return;
		}

		setAddingItemKey(`${item.type}-${item.object_id}`);
		try {
			await props.onAdd({
				type: item.type,
				id: item.object_id,
				order_id: item.object_id,
				name: item.name,
				release_year: item.release_year,
				cover_url: item.cover_url,
				game_status: item.game_status,
			});
			setQuery('');
			setActiveIndex(-1);
		} catch {
			// Ошибку показывает компонент, который сохраняет выбранный элемент.
		} finally {
			setAddingItemKey('');
		}
	}, [addingItemKey, props.disabled, props.onAdd]);

	const onKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
		if (event.key === 'ArrowDown' && selectableItems.length > 0) {
			event.preventDefault();
			setActiveIndex(index => (index + 1) % selectableItems.length);
		} else if (event.key === 'ArrowUp' && selectableItems.length > 0) {
			event.preventDefault();
			setActiveIndex(index => (index <= 0 ? selectableItems.length - 1 : index - 1));
		} else if (event.key === 'Enter') {
			event.preventDefault();
			if (selectableItems[activeIndex]) {
				void addItem(selectableItems[activeIndex]);
			}
		} else if (event.key === 'Escape') {
			setFocused(false);
			setActiveIndex(-1);
		}
	}, [activeIndex, addItem, selectableItems]);

	let flatIndex = 0;
	const showResults = isFocused && !!normalizedQuery;

	return (
		<div className={bem.block()}>
			<div className={bem.element('control')}>
				<LuSearch className={bem.element('search-icon')} />
				<input
					type='text'
					disabled={props.disabled}
					value={query}
					placeholder='Игра, фильм или сериал'
					aria-label='Поиск контента для подборки'
					autoComplete='off'
					className={bem.element('input')}
					onChange={event => {
						setFocused(true);
						setQuery(event.target.value);
					}}
					onKeyDown={onKeyDown}
					onFocus={() => {
						if (blurTimeoutRef.current) {
							window.clearTimeout(blurTimeoutRef.current);
						}
						setFocused(true);
					}}
					onBlur={() => {
						blurTimeoutRef.current = window.setTimeout(() => setFocused(false), 120);
					}}
				/>
				{!!query && (
					<button
						type='button'
						className={bem.element('clear')}
						aria-label='Очистить поиск'
						onMouseDown={event => event.preventDefault()}
						onClick={() => setQuery('')}
					>
						<LuX />
					</button>
				)}
			</div>

			{showResults && (
				<div className={bem.element('results')}>
					{isLoading ? (
						<div className={bem.element('state')}>Ищем в базе...</div>
					) : isError ? (
						<div className={bem.element('state')}>Не удалось выполнить поиск</div>
					) : selectableItems.length > 0 ? sections.map(section => section.items.length > 0 && (
						<section className={bem.element('section')} key={section.key}>
							<div className={bem.element('section-title')}>
								{section.icon}
								<span>{section.title}</span>
							</div>
							{section.items.map(item => {
								const itemIndex = flatIndex;
								flatIndex += 1;
								const releaseStatusBadge = item.type === 'game'
									? getGameReleaseStatusBadge(item.game_status)
									: null;
								return (
									<button
										type='button'
										key={`${item.type}-${item.object_id}`}
										className={bem.element('result', {active: activeIndex === itemIndex})}
										disabled={props.disabled || !!addingItemKey}
										onMouseDown={event => event.preventDefault()}
										onMouseEnter={() => setActiveIndex(itemIndex)}
										onClick={() => void addItem(item)}
									>
										<span className={bem.element('result-cover')}>
											{item.cover_url ? <img src={item.cover_url} alt='' /> : null}
										</span>
										<span className={bem.element('result-main')}>
											<span className={bem.element('result-name')}>{item.name}</span>
											{releaseStatusBadge && (
												<StatusBadge
													label={releaseStatusBadge.label}
													tone={releaseStatusBadge.tone}
													size='sm'
												/>
											)}
										</span>
										<span className={bem.element('result-year')}>{item.release_year || ''}</span>
										<LuPlus aria-hidden='true' />
									</button>
								);
							})}
						</section>
					)) : (
						<div className={bem.element('state')}>Ничего не найдено</div>
					)}
				</div>
			)}
		</div>
	);
}

export default CollectionContentSearch;
