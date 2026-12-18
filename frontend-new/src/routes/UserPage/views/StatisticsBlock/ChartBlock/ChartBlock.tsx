import {useBem} from 'application/hooks';
import {categories, formatNumber} from '../chartConfig';
import type {IUserStats} from '../types';

export default function ChartBlock({stats}: {stats: IUserStats}) {
	const bem = useBem('stats-block');
	const items = categories.map(item => ({
		...item,
		hours: Number(stats[item.key]?.total_spent_time || 0),
	}));
	const total = items.reduce((sum, item) => sum + item.hours, 0);
	return (
		<section className={bem.element('panel', {overview: true})}>
			<div>
				<h3>Время на игры, фильмы и сериалы</h3>
				<div className={bem.element('total')}>{formatNumber(total)} <span>ч</span></div>
			</div>
			<div className={bem.element('bar')} aria-hidden>
				{items.map(({key, hours}) => hours > 0 && (
					<span key={key} className={bem.element('segment', {[key]: true})} style={{flex: hours}} />
				))}
			</div>
			<div className={bem.element('breakdown')}>
				{items.map(({key, title, Icon, hours, countLabel}) => (
					<div key={key} className={bem.element('category', {[key]: true})}>
						<span><Icon aria-hidden />{title}</span>
						<strong>{formatNumber(hours)} ч</strong>
						<small>{countLabel} · {formatNumber(stats[key]?.count || 0)}</small>
					</div>
				))}
			</div>
		</section>
	);
}
