import {LuArrowDown, LuArrowDownUp, LuArrowUp} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import {formatScore, formatSpentTime} from 'shared/mediaProgress';
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from 'ui/Table/Table';

import StatusBadge from '../../../../../shared/StatusBadge';
import {getGameReleaseStatusBadge} from '../../../../../shared/mediaStatus';
import './item-table.scss';

import type {IItemData, IItemField, TItemSortField} from '../itemData';

interface IItemTableProps {
	items: IItemData[],
	fields: IItemField[],
	name: string,
	sort: {field: TItemSortField, isAsc: boolean} | null,
	onSort: (field: TItemSortField) => void,
}

const SORT_INDICATORS = {
	ascending: LuArrowUp,
	descending: LuArrowDown,
	none: LuArrowDownUp,
};

const TIME_SORT_LABELS = {
	ascending: 'Время, по возрастанию',
	descending: 'Время, по убыванию',
	none: 'Сортировать по времени',
};

const RELEASE_DATE_SORT_LABELS = {
	ascending: 'Дата выпуска от старых к новым',
	descending: 'Дата выпуска от новых к старым',
	none: 'Сортировать по дате выпуска',
};

export default function ItemTable({
	items,
	fields,
	name,
	sort,
	onSort,
}: IItemTableProps) {
	const bem = useBem('item-table');
	const hasProgress = fields.some(field => field.key === 'progress');
	const hasSpentTime = fields.some(field => field.key === 'spent_time');
	const extraColumn = bem.element('number', {extra: true});

	const sortDirection = (field: TItemSortField): 'ascending' | 'descending' | undefined => {
		if (sort?.field === field) {
			return sort.isAsc ? 'ascending' : 'descending';
		}
		return undefined;
	};

	const renderSortButton = (field: TItemSortField, label: string, mobileLabels?: typeof TIME_SORT_LABELS) => {
		const direction = sortDirection(field);
		const order = direction ?? 'none';
		const Icon = SORT_INDICATORS[order];

		return (
			<button
				type='button'
				className={bem.element('sort-button', {
					active: !!direction,
					mobile: !!mobileLabels,
				})}
				aria-label={mobileLabels?.[order]}
				onClick={() => onSort(field)}
			>
				{label}
				<Icon aria-hidden='true' />
			</button>
		);
	};

	return (
		<Table
			className={bem.block()}
			aria-label={name}
		>
			<TableHeader>
				<TableRow>
					<TableHead
						scope='col'
						aria-label='Название'
						aria-sort={sortDirection('name')}
					>
						<div className={bem.element('title-sort')}>
							{renderSortButton('name', 'Название')}
							{renderSortButton('release_date', 'Дата', RELEASE_DATE_SORT_LABELS)}
							{hasSpentTime && renderSortButton('spent_time', 'Время', TIME_SORT_LABELS)}
						</div>
					</TableHead>
					<TableHead
						scope='col'
						className={extraColumn}
						aria-sort={sortDirection('release_date')}
					>
						{renderSortButton('release_date', 'Дата выпуска')}
					</TableHead>
					<TableHead
						scope='col'
						className={bem.element('status')}
					>
						Статус
					</TableHead>
					<TableHead
						scope='col'
						className={bem.element('number')}
						aria-sort={sortDirection('score')}
					>
						{renderSortButton('score', 'Оценка')}
					</TableHead>
					{hasProgress && (
						<TableHead
							scope='col'
							className={extraColumn}
						>
							Прогресс
						</TableHead>
					)}
					{hasSpentTime && (
						<TableHead
							scope='col'
							className={extraColumn}
							aria-sort={sortDirection('spent_time')}
						>
							{renderSortButton('spent_time', 'Время, ч')}
						</TableHead>
					)}
				</TableRow>
			</TableHeader>
			<TableBody>
				{items.map(item => {
					const releaseStatus = getGameReleaseStatusBadge(item.game_status);
					const releaseDate = item.release_date_display || item.release_date?.split('-').reverse().join('.');
					const time = formatSpentTime(item.spent_time);
					return (
						<TableRow key={item.key}>
							<TableHead scope='row'>
								<div className={bem.element('title')}>
									<a
										className={bem.element('link')}
										href={item.link || '#'}
									>
										{item.name || 'Без названия'}
									</a>
									{releaseStatus && (
										<StatusBadge
											label={releaseStatus.label}
											tone={releaseStatus.tone}
											size='sm'
										/>
									)}
								</div>
								{(hasProgress || hasSpentTime) && (
									<div className={bem.element('mobile-meta')}>
										{hasProgress && item.progress && <span>Серии {item.progress}</span>}
										{hasSpentTime && time !== '-' && <span>{time} ч</span>}
									</div>
								)}
								{item.review?.trim() && (
									<details className={bem.element('review')}>
										<summary className={bem.element('review-trigger')}>Отзыв</summary>
										<p className={bem.element('review-text')}>{item.review}</p>
									</details>
								)}
							</TableHead>
							<TableCell className={extraColumn}>
								{releaseDate || '-'}
							</TableCell>
							<TableCell className={bem.element('status')}>{item.status || '-'}</TableCell>
							<TableCell className={bem.element('number')}>{formatScore(item.score)}</TableCell>
							{hasProgress && <TableCell className={extraColumn}>{item.progress || '-'}</TableCell>}
							{hasSpentTime && <TableCell className={extraColumn}>{time}</TableCell>}
						</TableRow>
					);
				})}
			</TableBody>
		</Table>
	);
}
