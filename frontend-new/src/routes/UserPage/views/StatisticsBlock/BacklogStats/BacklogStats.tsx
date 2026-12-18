import {useBem} from 'application/hooks';
import {categories, formatNumber} from '../chartConfig';
import type {IBacklogStats} from '../types';

export default function BacklogStats({data}: {data?: IBacklogStats}) {
	const bem = useBem('stats-block');
	if (!data?.counts.total) return <div className={bem.element('empty')}>В планах пока ничего нет</div>;
	return (
		<table className={bem.element('table')} aria-label='Планы по категориям'>
			<thead>
				<tr>
					<th scope='col'>Категория</th>
					<th scope='col'>Всего</th>
					<th scope='col'>В среднем в планах</th>
					<th scope='col'>Нужно времени</th>
				</tr>
			</thead>
			<tbody>
				{categories.map(({group, title}) => (
					<tr key={group}>
						<th scope='row'>{title}</th>
						<td>{formatNumber(data.counts[group])}</td>
						<td>{formatNumber(data.average_age_days[group])} дн.</td>
						<td>≈ {formatNumber(data.estimated_hours_to_close[group])} ч</td>
					</tr>
				))}
			</tbody>
			<tfoot>
				<tr>
					<th scope='row'>Итого</th>
					<td>{formatNumber(data.counts.total)}</td>
					<td>{formatNumber(data.average_age_days.overall)} дн.</td>
					<td>≈ {formatNumber(data.estimated_hours_to_close.total)} ч</td>
				</tr>
			</tfoot>
		</table>
	);
}
