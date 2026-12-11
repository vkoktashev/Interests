import {useMemo, useRef} from 'react';
import {CSVLink} from 'react-csv';
import {LuLayoutGrid, LuTable2} from 'react-icons/lu';
import {useQueryParams} from 'use-query-params';

import {useBem} from 'application/hooks';
import {InputField} from 'ui/form';
import RequestState from 'ui/RequestState/RequestState';

import useWindowDimensions from '../../../../../hooks/useWindowDimensions';
import ItemListFooter from '../ItemListFooter/ItemListFooter';
import ItemListToolbar from '../ItemListToolbar/ItemListToolbar';
import ItemTable from '../ItemTable/ItemTable';
import ItemTile from '../ItemTile/ItemTile';
import {DEFAULT_PAGE_SIZE, LIST_QUERY_PARAMS, PAGE_SIZES} from '../listQuery';

import './item-block.scss';

import type {IItemData, IItemField, IItemStatus, TItemSortField} from '../itemData';

interface IItemBlockProps {
	items?: IItemData[],
	statuses: IItemStatus[],
	fields: IItemField[],
	name: string,
}

const SORT_OPTIONS = [
	{
		field: 'name',
		isDescFirst: false,
		ascLabel: 'Название А–Я',
		descLabel: 'Название Я–А',
	},
	{
		field: 'release_date',
		isDescFirst: true,
		ascLabel: 'Дата выпуска · старые',
		descLabel: 'Дата выпуска · новые',
	},
	{
		field: 'score',
		isDescFirst: true,
		ascLabel: 'Оценка по возрастанию',
		descLabel: 'Оценка по убыванию',
	},
	{
		field: 'spent_time',
		isDescFirst: true,
		ascLabel: 'Время по возрастанию',
		descLabel: 'Время по убыванию',
	},
] as const;

const titleCollator = new Intl.Collator('ru', {
	sensitivity: 'base',
	numeric: true,
});

function ItemBlock({items, statuses, fields, name}: IItemBlockProps) {
	const bem = useBem('item-block');
	const rowsRef = useRef<HTMLDivElement | null>(null);
	const { width } = useWindowDimensions();
	const [urlQuery, setUrlQuery] = useQueryParams(LIST_QUERY_PARAMS);

	const statusFilters = useMemo(
		() => statuses.filter(status => urlQuery.status?.includes(status.id)).map(status => status.id),
		[urlQuery.status, statuses],
	);
	const query = urlQuery.q || '';
	const isTableView = urlQuery.view === 'table';
	const pageSize = PAGE_SIZES.includes(urlQuery.size) ? urlQuery.size : DEFAULT_PAGE_SIZE;
	const page = urlQuery.page > 0 ? urlQuery.page : 1;
	const sortOptions = SORT_OPTIONS.filter(option =>
		option.field === 'release_date' || fields.some(field => field.key === option.field));
	const sortField = urlQuery.sort?.replace(/^-/, '');
	const sortOption = sortOptions.find(option => option.field === sortField);
	const sort = sortOption
		? {field: sortOption.field, isAsc: !urlQuery.sort.startsWith('-')}
		: null;
	const sortChoices = sortOptions.flatMap(option => {
		const ascending = {value: option.field, label: option.ascLabel};
		const descending = {value: `-${option.field}`, label: option.descLabel};
		return option.isDescFirst ? [descending, ascending] : [ascending, descending];
	});

	const filteredItems = useMemo(() => {
		const statusLabels = statuses
			.filter(status => statusFilters.includes(status.id))
			.map(status => status.label);
		const normalizedQuery = query.toLowerCase();

		return (items || [])
			.filter(item => item.name.toLowerCase().includes(normalizedQuery)
				&& (!statusLabels.length || statusLabels.includes(item.status)))
			.sort((a, b) => {
				if (!sort) {
					return 0;
				}
				const direction = sort.isAsc ? 1 : -1;
				if (sort.field === 'name') {
					return titleCollator.compare(a.name, b.name) * direction;
				}
				if (sort.field === 'release_date') {
					if (!a.release_date || !b.release_date) {
						return Number(!a.release_date) - Number(!b.release_date);
					}
					return a.release_date.localeCompare(b.release_date) * direction;
				}

				const field1 = parseFloat(String(a[sort.field]));
				const field2 = parseFloat(String(b[sort.field]));
				if (field1 > field2) return direction;
				if (field1 < field2) return -direction;
				return 0;
			});
	}, [items, statuses, statusFilters, query, sort?.field, sort?.isAsc]);
	const pageItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);

	const changeSort = (value?: string) => {
		setUrlQuery({sort: value, page: undefined}, 'replaceIn');
	};

	const toggleSort = (field: TItemSortField) => {
		const option = sortOptions.find(item => item.field === field);
		if (!option) {
			return;
		}
		const firstSort = option.isDescFirst ? `-${option.field}` : option.field;
		const secondSort = option.isDescFirst ? option.field : `-${option.field}`;
		let nextSort = firstSort;
		if (sort?.field === option.field) {
			nextSort = urlQuery.sort === firstSort ? secondSort : undefined;
		}
		changeSort(nextSort);
	};

	const resetStatusFilters = () => {
		setUrlQuery({status: [], page: undefined}, 'replaceIn');
	};

	const toggleStatusFilter = (id: string, checked: boolean) => {
		setUrlQuery(({status}) => {
			const nextStatuses = (status || []).filter(value => value !== id);
			if (checked) {
				nextStatuses.push(id);
			}
			return {status: nextStatuses, page: undefined};
		}, 'replaceIn');
	};

	const changeView = (table: boolean) => {
		if (table !== isTableView) {
			setUrlQuery({view: table ? 'table' : undefined}, 'replaceIn');
		}
	};

	const changePageSize = (value: number) => {
		setUrlQuery({
			size: value === DEFAULT_PAGE_SIZE ? undefined : value,
			page: undefined,
		}, 'replaceIn');
	};

	const searchInput = (
		<InputField
			value={query}
			onChange={value => setUrlQuery({q: value || undefined, page: undefined}, 'replaceIn')}
			placeholder='Поиск'
			inputProps={{'aria-label': 'Поиск в списке'}}
			fieldLayoutClassName={bem.element('field-layout')}
		/>
	);
	const viewSwitch = (
		<div
			className={bem.element('view-switch')}
			role='group'
			aria-label='Вид списка'
		>
			<button
				type='button'
				className={bem.element('view-button')}
				aria-pressed={!isTableView}
				onClick={() => changeView(false)}
			>
				<LuLayoutGrid aria-hidden='true' />
				Плитки
			</button>
			<button
				type='button'
				className={bem.element('view-button')}
				aria-pressed={isTableView}
				onClick={() => changeView(true)}
			>
				<LuTable2 aria-hidden='true' />
				Таблица
			</button>
		</div>
	);
	const footer = (
		<ItemListFooter
			compact={width <= 540}
			list={{
				total: filteredItems.length,
				page,
				pageSize,
			}}
			onPageChange={nextPage => {
				setUrlQuery({page: nextPage > 1 ? nextPage : undefined}, 'pushIn');
				rowsRef.current?.scrollIntoView({
					behavior: 'smooth',
					block: 'start',
				});
			}}
			onPageSizeChange={changePageSize}
			csvLink={(
				<CSVLink
					data={items ? items : []}
					headers={fields}
					separator=';'
					filename={`interests ${name}.csv`}
				>
					Скачать CSV
				</CSVLink>
			)}
		/>
	);

	return (
		<div className={bem.block()}>
			<ItemListToolbar
				search={searchInput}
				viewSwitch={viewSwitch}
				statuses={statuses}
				activeStatuses={statusFilters}
				onToggleStatus={toggleStatusFilter}
				onResetStatuses={resetStatusFilters}
				showSort={!isTableView}
				sort={sort ? urlQuery.sort : undefined}
				sortChoices={sortChoices}
				onSortChange={changeSort}
			/>
			<div
				ref={rowsRef}
				className={bem.element('rows')}
			>
				{isTableView && (
					<ItemTable
						items={pageItems}
						fields={fields}
						name={name}
						sort={sort}
						onSort={toggleSort}
					/>
				)}
				{!isTableView && pageItems.length > 0 && (
					<ul
						className={bem.element('tile-grid')}
						aria-label={name}
					>
						{pageItems.map(item => (
							<ItemTile
								key={item.key}
								data={item}
							/>
						))}
					</ul>
				)}
				{pageItems.length === 0 && (
					<RequestState
						status='empty'
						message='По выбранным фильтрам ничего не найдено'
					/>
				)}
			</div>
			{footer}
		</div>
	);
}

export default ItemBlock;
