import SegmentedControl from 'shared/SegmentedControl/SegmentedControl';
import {type CSSProperties, useState} from 'react';
import {useBem, useDispatch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import RequestState from 'ui/RequestState/RequestState';
import PersonalityTopModal from '../../../../modals/PersonalityTopModal';
import {ProfileTabSkeleton} from '../../ProfileSkeleton';
import {useProfileStatisticsQuery} from '../../profileApi';
import ScoreComparison from './ScoreComparison';
import PersonalRecords from './PersonalRecords';
import GenresChart from './GenresChart/GenresChart';
import YearsChart from './YearsChart/YearsChart';
import ChartBlock from './ChartBlock/ChartBlock';
import TopPersonalities from './TopPersonalities/TopPersonalities';
import StatusFunnel from './StatusFunnel/StatusFunnel';
import ScoreStats from './ScoreStats/ScoreStats';
import ActivityStats from './ActivityStats/ActivityStats';
import BacklogStats from './BacklogStats/BacklogStats';
import {categories, formatNumber} from './chartConfig';
import type {IUserStats} from './types';
import './statistics-block.scss';

const palette = Object.fromEntries(categories.map(({key, color}) => [`--stats-${key}`, color])) as CSSProperties;

function CategoryDetails({stats}: {stats: IUserStats}) {
	const bem = useBem('stats-block');
	const available = categories.filter(item => stats[item.key]);
	const [byScore, setByScore] = useState(true);
	const [selected, setSelected] = useState(available[0]?.key);
	const current = available.find(item => item.key === selected) || available[0];
	const data = current && stats[current.key];
	if (!data) return null;
	return (
		<section className={bem.element('panel')}>
			<div className={bem.element('head')}>
				<h3>Жанры и годы выхода</h3>
				<SegmentedControl
					className={bem.element('switch')}
					label='Категория'
					value={current.key}
					options={available.map(({key, title}) => ({value: key, label: title}))}
					onChange={setSelected}
				/>
			</div>
			<div className={bem.element('details', {[current.key]: true})}>
				<div>
					<h4>Любимые жанры</h4>
					<SegmentedControl
						className={bem.element('switch', {genres: true})}
						label='Рейтинг жанров'
						value={byScore ? 'score' : 'time'}
						options={[
							{value: 'score', label: 'По оценке'},
							{value: 'time', label: 'По времени'},
						]}
						onChange={value => setByScore(value === 'score')}
					/>
					<GenresChart category={data} byScore={byScore} minimum={stats.genre_minimum} />
				</div>
				<div>
					<h4>{current.title} по годам выхода</h4>
					<YearsChart color={current.color} chartData={data.years || []} />
				</div>
				{current.key === 'episodes' && (
					<div>
						<h4>Сезоны по годам выхода</h4>
						<YearsChart color={current.color} chartData={data.season_years || []} />
					</div>
				)}
			</div>
		</section>
	);
}

export default function StatisticsBlock({userId}: {userId: number}) {
	const bem = useBem('stats-block');
	const dispatch = useDispatch();
	const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
	const {currentData: stats, isFetching, isError, refetch} = useProfileStatisticsQuery(
		{userId, timezone}, {refetchOnMountOrArgChange: true},
	);

	if (isFetching && !stats) return <ProfileTabSkeleton tab='stats' />;
	if (isError) return <RequestState status='error' message='Не удалось загрузить статистику' onRetry={refetch} />;
	if (!stats || !Object.keys(stats).length) return <RequestState status='empty' message='Статистики пока нет' />;

	const rankings = [
		{topType: 'actors', title: 'Актёры', subject: 'актёров', emptyLabel: 'Пока нет лайков за актёрскую игру в фильмах и сериалах', items: stats.top_actors},
		{topType: 'directors', title: 'Режиссёры', subject: 'режиссёров', emptyLabel: 'Пока нет лайков за режиссуру в фильмах', items: stats.top_directors},
		{topType: 'studios', title: 'Студии', subject: 'студий', emptyLabel: 'Нет данных по студиям', items: stats.top_developers},
	] as const;

	return (
		<div className={bem.block()} key={userId} style={palette}>
			<ChartBlock stats={stats} />
			<PersonalRecords stats={stats} />
			<section className={bem.element('panel')}>
				<h3>Активность за год</h3>
				<ActivityStats data={stats.activity} />
			</section>
			<div className={bem.element('pair')}>
				<section className={bem.element('panel')}>
					<h3>Оценки</h3>
					<ScoreStats data={stats.scores} />
				</section>
				<section className={bem.element('panel')}>
					<h3>Статусы</h3>
					<StatusFunnel data={stats.status_funnel} />
				</section>
			</div>
			<ScoreComparison userId={userId} />
			<section className={bem.element('panel')}>
				<h3>В планах · {formatNumber(stats.backlog?.counts.total || 0)}</h3>
				<BacklogStats data={stats.backlog} />
			</section>
			<CategoryDetails stats={stats} />
			<div className={bem.element('rankings')}>
				{rankings.map(({topType, title, subject, emptyLabel, items}) => (
					<section className={bem.element('panel')} key={topType}>
						<h3>{title}</h3>
						<TopPersonalities
							chartData={items || []}
							emptyLabel={emptyLabel}
							userId={userId}
							topType={topType}
							onOpenFull={() => dispatch(openModal(PersonalityTopModal, {
								userId, topType, title: `Полный топ ${subject}`, emptyLabel,
							}))}
						/>
					</section>
				))}
			</div>
		</div>
	);
}
