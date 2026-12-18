import {useBem} from 'application/hooks';
import {categories, formatNumber} from '../chartConfig';
import type {IStatusFunnel} from '../types';

const statuses = [
	['planned', 'В планах'],
	['in_progress', 'В процессе'],
	['completed', 'Завершено'],
	['dropped', 'Брошено'],
] as const;

export default function StatusFunnel({data}: {data?: IStatusFunnel}) {
	const bem = useBem('stats-block');
	if (!data) return <div className={bem.element('empty')}>Нет данных по статусам</div>;
	const columns = categories.map(item => ({
		...item,
		total: statuses.reduce((sum, [status]) => sum + (data[item.group]?.[status] || 0), 0),
	}));
	return (
		<table className={bem.element('table')} aria-label='Статусы по категориям'>
			<thead>
				<tr>
					<th scope='col'>Статус</th>
					{columns.map(({title}) => <th key={title} scope='col'>{title}</th>)}
				</tr>
			</thead>
			<tbody>
				{statuses.map(([status, name]) => (
					<tr key={status}>
						<th scope='row'>{name}</th>
						{columns.map(({key, group, total}) => {
							const count = data[group]?.[status] || 0;
							return (
								<td key={key}>
									{formatNumber(count)}
									<div className={bem.element('track')} aria-hidden>
										<span className={bem.element('segment', {[key]: true})} style={{width: total ? `${100 * count / total}%` : 0}} />
									</div>
								</td>
							);
						})}
					</tr>
				))}
			</tbody>
		</table>
	);
}
