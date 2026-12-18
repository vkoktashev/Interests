import {useBem} from 'application/hooks';
import pluralizeRu from 'shared/pluralizeRu';
import {formatNumber} from '../chartConfig';
import type {ICategoryStats} from '../types';

interface GenresChartProps {
	category: ICategoryStats,
	byScore: boolean,
	minimum?: number,
}

export default function GenresChart({category, byScore, minimum}: GenresChartProps) {
	const bem = useBem('stats-block');
	if (byScore) {
		const scores = category.genre_scores || [];
		return (
			<div className={bem.element('genres')}>
				<p className={bem.element('genre-note')}>
					Средняя оценка из 10{minimum && ` · от ${minimum} ${pluralizeRu(minimum, 'оценки', 'оценок', 'оценок')}`}
				</p>
				{!scores.length && <div className={bem.element('empty')}>Пока недостаточно оценок</div>}
				{scores.map(({name, average, count}) => (
					<div className={bem.element('genre-score')} key={name}>
						<div>
							<span>{name}</span>
							<small>{formatNumber(count)} {pluralizeRu(count, 'оценка', 'оценки', 'оценок')}</small>
							<strong>{formatNumber(average)}</strong>
						</div>
						<div className={bem.element('track')} aria-hidden>
							<span style={{width: `${average * 10}%`}} />
						</div>
					</div>
				))}
			</div>
		);
	}

	const genres = category.genres.filter(item => item.name)
		.sort((a, b) => b.spent_time_percent - a.spent_time_percent).slice(0, 10);
	if (!genres.length) return <div className={bem.element('empty')}>Нет данных по жанрам</div>;
	return (
		<div className={bem.element('genres')}>
			<p className={bem.element('genre-note')}>Доля времени по жанрам</p>
			{genres.map(({name, spent_time_percent: share}) => (
				<div className={bem.element('genre')} key={name}>
					<span>{name}</span>
					<div className={bem.element('track')} aria-hidden>
						<span style={{width: `${Math.min(share, 100)}%`}} />
					</div>
					<strong>{formatNumber(share)} %</strong>
				</div>
			))}
		</div>
	);
}
