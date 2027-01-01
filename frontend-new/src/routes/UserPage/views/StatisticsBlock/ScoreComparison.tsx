import SegmentedControl from 'shared/SegmentedControl/SegmentedControl';
import {useState} from 'react';
import {Link} from 'react-router';
import {useBem} from 'application/hooks';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'ui/DropdownMenu/DropdownMenu';
import RequestState from 'ui/RequestState/RequestState';
import {useScoreComparisonQuery} from '../../profileApi';
import {formatNumber} from './chartConfig';
import type {IScoreComparison} from './types';
import './score-comparison.scss';

const filters = [
	['all', 'Все'], ['game', 'Игры'], ['movie', 'Фильмы'], ['show', 'Сериалы'],
] as const;
const ticks = Array.from({length: 11}, (_, index) => index);
const source = {game: 'IGDB', movie: 'TMDB', show: 'TMDB'};

function path(item: IScoreComparison) {
	return `/${item.type}/${encodeURIComponent(item.id)}`;
}

function signed(value: number) {
	const rounded = Math.round(value * 100) / 100;
	return rounded ? `${rounded > 0 ? '+' : '−'}${formatNumber(Math.abs(rounded))}` : '0';
}

function RatingsPlot({items}: {items: IScoreComparison[]}) {
	const bem = useBem('score-comparison');
	const groups = new Map<string, IScoreComparison[]>();
	for (const item of items) {
		const key = `${item.score}-${Math.round(item.public_score)}`;
		const group = groups.get(key);
		if (group) group.push(item);
		else groups.set(key, [item]);
	}
	const largest = Math.max(...Array.from(groups.values(), group => group.length));
	return (
		<div className={bem.element('plot')}>
			<h4>Оценка в профиле ↑</h4>
			<div className={bem.element('grid')}>
				{ticks.slice(1).reverse().map(score => (
					<div key={score} className={bem.element('row')}>
						<span>{score}</span>
						{ticks.map(rating => {
							const group = groups.get(`${score}-${rating}`);
							if (!group) return <span key={rating} className={bem.element('blank')} />;
							const label = `В профиле ${score}, у аудитории ≈ ${rating} · ${group.length} шт.`;
							const size = 28 + 60 * Math.sqrt(group.length / largest);
							return (
								<DropdownMenu key={rating}>
									<DropdownMenuTrigger asChild>
										<button type='button' title={label} aria-label={label}
											className={bem.element('dot', {above: score > rating, below: score < rating})}>
											<span style={{width: `${size}%`}} />
										</button>
									</DropdownMenuTrigger>
									<DropdownMenuContent className={bem.element('menu')} collisionPadding={8}>
										<strong>{label}</strong>
										{group.map(item => (
											<DropdownMenuItem asChild key={path(item)}>
												<Link to={path(item)}>
													<span>{item.title}</span>
													<small>{source[item.type]} {formatNumber(item.public_score)}</small>
												</Link>
											</DropdownMenuItem>
										))}
									</DropdownMenuContent>
								</DropdownMenu>
							);
						})}
					</div>
				))}
				<div className={bem.element('row')}>
					<span />
					{ticks.map(tick => <span key={tick}>{tick}</span>)}
				</div>
			</div>
			<h4>Оценка аудитории →</h4>
			<p>На графике оценки округлены до целых. Чем крупнее точка, тем больше произведений. Нажмите на точку, чтобы увидеть список.</p>
		</div>
	);
}

function Differences({items, higher}: {items: IScoreComparison[], higher: boolean}) {
	const bem = useBem('score-comparison');
	return (
		<div className={bem.element('list', {higher})}>
			<h4>{higher ? 'В профиле выше' : 'В профиле ниже'}</h4>
			{!items.length && <p>Таких оценок нет</p>}
			{items.map(item => (
				<Link key={path(item)} to={path(item)} className={bem.element('item')}>
					<span>{item.title}</span>
					<small>{item.score} / {source[item.type]} {formatNumber(item.public_score)}</small>
					<strong>{signed(item.score - item.public_score)}</strong>
				</Link>
			))}
		</div>
	);
}

function ComparisonDetails({items}: {items: IScoreComparison[]}) {
	const bem = useBem('score-comparison');
	const profile = items.reduce((sum, item) => sum + item.score, 0) / items.length;
	const audience = items.reduce((sum, item) => sum + item.public_score, 0) / items.length;
	const sorted = [...items].sort((a, b) =>
		(a.score - a.public_score) - (b.score - b.public_score) || a.title.localeCompare(b.title, 'ru'));
	return (
		<div className={bem.block()}>
			<dl className={bem.element('summary')}>
				<div><dt>Сравнено</dt><dd>{formatNumber(items.length)}</dd></div>
				<div><dt>В профиле</dt><dd>{formatNumber(profile)}</dd></div>
				<div><dt>У аудитории</dt><dd>{formatNumber(audience)}</dd></div>
				<div><dt title='Вычисляется до округления средних оценок'>Разница средних</dt><dd>{signed(profile - audience)}</dd></div>
			</dl>
			<div className={bem.element('body')}>
				<RatingsPlot items={items} />
				<div className={bem.element('lists')}>
					<Differences higher items={sorted.filter(item => item.score > item.public_score).slice(-5).reverse()} />
					<Differences higher={false} items={sorted.filter(item => item.score < item.public_score).slice(0, 5)} />
				</div>
			</div>
		</div>
	);
}

export default function ScoreComparison({userId}: {userId: number}) {
	const bem = useBem('stats-block');
	const [filter, setFilter] = useState<typeof filters[number][0]>('all');
	const {currentData, isError, refetch} = useScoreComparisonQuery(userId, {refetchOnMountOrArgChange: true});
	const items = currentData?.filter(item => filter === 'all' || filter === item.type);
	return (
		<section className={bem.element('panel')}>
			<div className={bem.element('head')}>
				<div>
					<h3>Сравнение с аудиторией</h3>
					<p className={bem.element('comparison-note')}>Игры — IGDB, фильмы и сериалы — TMDB. Учитываются только пары оценок.</p>
				</div>
				<SegmentedControl
					className={bem.element('switch')}
					label='Категория сравнения'
					value={filter}
					options={filters.map(([value, label]) => ({value, label}))}
					onChange={setFilter}
				/>
			</div>
			{isError ? <RequestState status='error' message='Не удалось сравнить оценки' onRetry={refetch} />
				: !items ? <div role='status'>Сравниваем оценки…</div>
					: items.length ? <ComparisonDetails key={filter} items={items} />
						: <div className={bem.element('empty')}>Пока нет оценок для сравнения с {filter === 'all' ? 'IGDB и TMDB' : source[filter]}</div>}
		</section>
	);
}
