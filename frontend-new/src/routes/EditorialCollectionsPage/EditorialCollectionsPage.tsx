import {useId, useMemo, useState} from 'react';
import {LuChevronDown, LuSearch, LuX} from 'react-icons/lu';
import {useSearchParams} from 'react-router';

import {useEditorialCollectionsQuery} from 'api/collectionsApi';
import {useBem} from 'application/hooks';
import CollectionCard, {type ICollection} from 'shared/CollectionCard/CollectionCard';
import pluralizeRu from 'shared/pluralizeRu';
import RequestState from 'ui/RequestState/RequestState';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';
import {CollectionCardsSkeleton} from 'ui/Skeleton/Skeleton';
import './editorial-collections-page.scss';

const PREVIEW_SIZE = 4;
const normalize = (value: string) => value.trim().toLocaleLowerCase('ru-RU');
const titleWithYear = /^(.+?)\s+((?:19|20)\d{2})$/;

interface ICollectionSeries {
	title: string;
	items: ICollection[];
}

const getYear = ({title}: ICollection) => title.trim().match(titleWithYear)?.[2] || '';
const newestFirst = (a: ICollection, b: ICollection) => getYear(b).localeCompare(getYear(a));

function groupCollections(collections: ICollection[]) {
	const series = new Map<string, ICollectionSeries>();
	const standalone: ICollection[] = [];
	const years = new Set<string>();

	for (const collection of collections) {
		const match = collection.title.trim().match(titleWithYear);
		if (!match) {
			standalone.push(collection);
			continue;
		}
		const [, title, year] = match;
		years.add(year);
		const key = normalize(title);
		if (!series.has(key)) {
			series.set(key, {title, items: []});
		}
		series.get(key).items.push(collection);
	}

	const groups: ICollectionSeries[] = [];
	for (const group of series.values()) {
		if (group.items.length === 1) {
			standalone.push(group.items[0]);
		} else {
			group.items.sort(newestFirst);
			groups.push(group);
		}
	}
	return {standalone, groups, years: [...years].sort().reverse()};
}

function CollectionGrid({items, featured = false}: {items: ICollection[]; featured?: boolean}) {
	const bem = useBem('editorial-collections-page');
	return (
		<div className={bem.element('grid', {featured})}>
			{items.map(collection => <CollectionCard key={collection.id} collection={collection} strip={!featured} />)}
		</div>
	);
}

function Series({title, items}: ICollectionSeries) {
	const bem = useBem('editorial-collections-page');
	const [expanded, setExpanded] = useState(false);
	const id = useId();
	return (
		<section className={bem.element('series')} aria-labelledby={id}>
			<div className={bem.element('heading')}>
				<h2 id={id}>{title}</h2>
				{items.length > PREVIEW_SIZE && (
					<button type='button' className={bem.element('more')}
						aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
						{expanded ? 'Свернуть' : `Все выпуски (${items.length})`}
						<LuChevronDown aria-hidden />
					</button>
				)}
			</div>
			<CollectionGrid items={expanded ? items : items.slice(0, PREVIEW_SIZE)} />
		</section>
	);
}

export default function EditorialCollectionsPage() {
	const bem = useBem('editorial-collections-page');
	const [params, setParams] = useSearchParams();
	const query = params.get('q') || '';
	const year = params.get('year') || '';
	const {currentData: data, isLoading, isError, refetch} = useEditorialCollectionsQuery();
	const {standalone, groups, years} = useMemo(() => groupCollections(data || []), [data]);
	const search = normalize(query);
	const filter = (q: string, selectedYear: string) => {
		const next = new URLSearchParams(params);
		if (q) next.set('q', q);
		else next.delete('q');
		if (selectedYear) next.set('year', selectedYear);
		else next.delete('year');
		setParams(next, {replace: true});
	};

	const renderContent = () => {
		if (isLoading) return <CollectionCardsSkeleton className={bem.element('grid')} count={8} />;
		if (isError) return <RequestState status='error' message='Не удалось загрузить подборки' onRetry={refetch} />;
		if (!data?.length) return <RequestState status='empty' message='Подборок редакции пока нет' />;
		if (!search && !year) {
			return (
				<>
					{!!standalone.length && <CollectionGrid items={standalone} featured={standalone.length <= 2} />}
					{groups.map(group => <Series key={group.title} {...group} />)}
				</>
			);
		}

		const results = data.filter(item =>
			normalize(item.title).includes(search) && (!year || getYear(item) === year)).sort(newestFirst);

		return (
			<>
				<div className={bem.element('heading')}>
					<span role='status'>
						{results.length
							? `${results.length} ${pluralizeRu(results.length, 'подборка', 'подборки', 'подборок')}`
							: 'Ничего не найдено'}
					</span>
					<button type='button' className={bem.element('more')} onClick={() => filter('', '')}>
						<LuX aria-hidden />Сбросить
					</button>
				</div>
				<CollectionGrid items={results} />
			</>
		);
	};

	return (
		<div className={bem.block()}>
			<header className={bem.element('header')}>
				<h1>Подборки редакции</h1>
				<div className={bem.element('filters')}>
					<label className={bem.element('search')}>
						<LuSearch aria-hidden />
						<input type='search' aria-label='Поиск по названию' placeholder='Найти подборку'
							value={query} onChange={event => filter(event.target.value, year)} />
					</label>
					<Select value={year || 'all'} onValueChange={value => filter(query, value === 'all' ? '' : value)}>
						<SelectTrigger className={bem.element('year')} aria-label='Год выпуска'>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value='all'>Все годы</SelectItem>
							{years.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
						</SelectContent>
					</Select>
				</div>
			</header>

			{renderContent()}
		</div>
	);
}
