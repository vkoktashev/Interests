import React, {useMemo} from "react";
import {useBem, useDispatch, useFetch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import RequestState from 'ui/RequestState/RequestState';
import PersonalityTopModal from '../../../../modals/PersonalityTopModal';
import GenresChart from "./GenresChart/GenresChart";
import YearsChart from "./YearsChart/YearsChart";
import ChartBlock from "./ChartBlock/ChartBlock";
import TopPersonalities from "./TopPersonalities/TopPersonalities";
import StatusFunnel from "./StatusFunnel/StatusFunnel";
import ScoreStats from "./ScoreStats/ScoreStats";
import ActivityStats from "./ActivityStats/ActivityStats";
import BacklogStats from "./BacklogStats/BacklogStats";
import "./statistics-block.scss";
import {IUserStats} from "./types";

interface IStatisticsBlockProps {
	userId: number;
}

function StatisticsBlock({ userId }: IStatisticsBlockProps) {
	const bem = useBem('stats-block');
	const dispatch = useDispatch();
	const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
	const statsFetchConfig = useMemo(() => userId && ({
		url: `/analytics/users/${userId}/stats/?tz=${encodeURIComponent(userTimezone)}`,
		method: 'get',
	}), [userId, userTimezone]);
	const {data: stats, isLoading, axiosError, fetch} = useFetch<IUserStats>(statsFetchConfig);

	if (isLoading) {
		return <RequestState status='loading' />;
	}
	if (axiosError) {
		return <RequestState status='error' message='Не удалось загрузить статистику' onRetry={fetch} />;
	}
	if (!stats || !Object.keys(stats).length) {
		return <RequestState status='empty' message='Статистики пока нет' />;
	}
	const safeStats = stats;

	const categories = [
		{key: 'games', title: 'Игры', stats: safeStats?.games, countLabel: 'Сыграно'},
		{key: 'movies', title: 'Фильмы', stats: safeStats?.movies, countLabel: 'Просмотрено'},
		{key: 'episodes', title: 'Сериалы', stats: safeStats?.episodes, countLabel: 'Серий просмотрено'},
	];

	return (
		<div className={bem.block()}>
			<div className={bem.element('overview')}>
				<h3 className={bem.element('title')}>Распределение времени</h3>
				<ChartBlock stats={safeStats} />
			</div>

			<div className={bem.element('sections')}>
				<section className={bem.element('section')}>
					<div className={bem.element('section-head')}>
						<h3 className={bem.element('section-title')}>
							Дополнительная статистика
						</h3>
					</div>
					<div className={bem.element('extra-sections')}>
						<div className={bem.element('panel-card')}>
							<h4 className={bem.element('chart-title')}>Backlog-метрики</h4>
							<BacklogStats data={safeStats?.backlog}/>
						</div>
						<div className={bem.element('panel-card')}>
							<h4 className={bem.element('chart-title')}>Активность за год</h4>
							<ActivityStats data={safeStats?.activity}/>
						</div>
						<div className={bem.element('panel-card')}>
							<h4 className={bem.element('chart-title')}>Оценки и распределение (1-10)</h4>
							<ScoreStats data={safeStats?.scores}/>
						</div>
						<div className={bem.element('panel-card')}>
							<h4 className={bem.element('chart-title')}>Воронка статусов</h4>
							<StatusFunnel data={safeStats?.status_funnel}/>
						</div>
						<div className={bem.element('top-personalities')}>
							<div className={bem.element('panel-card')}>
								<h4 className={bem.element('chart-title')}>Топ актёров</h4>
								<TopPersonalities
									chartData={safeStats?.top_actors || []}
									emptyLabel="Нет данных по актёрам"
									withPersonLinks
									onOpenFull={() => dispatch(openModal(PersonalityTopModal, {
										userId,
										topType: 'actors',
										title: 'Полный топ актёров',
										emptyLabel: 'Нет данных по актёрам',
										withPersonLinks: true,
									}))}
								/>
							</div>
							<div className={bem.element('panel-card')}>
								<h4 className={bem.element('chart-title')}>Топ режиссёров</h4>
								<TopPersonalities
									chartData={safeStats?.top_directors || []}
									emptyLabel="Нет данных по режиссёрам"
									withPersonLinks
									onOpenFull={() => dispatch(openModal(PersonalityTopModal, {
										userId,
										topType: 'directors',
										title: 'Полный топ режиссёров',
										emptyLabel: 'Нет данных по режиссёрам',
										withPersonLinks: true,
									}))}
								/>
							</div>
							<div className={bem.element('panel-card')}>
								<h4 className={bem.element('chart-title')}>Топ студий</h4>
								<TopPersonalities
									chartData={safeStats?.top_developers || []}
									emptyLabel="Нет данных по студиям"
									onOpenFull={() => dispatch(openModal(PersonalityTopModal, {
										userId,
										topType: 'studios',
										title: 'Полный топ студий',
										emptyLabel: 'Нет данных по студиям',
									}))}
								/>
							</div>
						</div>
					</div>
				</section>
				{categories
					.filter(category => !!category.stats)
					.map(category => (
						<section className={bem.element('section')} key={category.key}>
							<div className={bem.element('section-head')}>
								<h3 className={bem.element('section-title')}>
									{category.title}
								</h3>
								<div className={bem.element('metrics')}>
									<div className={bem.element('metric')}>
										<span className={bem.element('metric-label')}>
											{category.countLabel}
										</span>
										<span className={bem.element('metric-value')}>
											{category.stats?.count || 0}
										</span>
									</div>
									<div className={bem.element('metric')}>
										<span className={bem.element('metric-label')}>
											Часов
										</span>
										<span className={bem.element('metric-value')}>
											{category.stats?.total_spent_time || 0}
										</span>
									</div>
								</div>
							</div>

							<div className={bem.element('charts')}>
								<div className={bem.element('chart-card')}>
									<h4 className={bem.element('chart-title')}>Популярные жанры</h4>
									<GenresChart chartData={category.stats?.genres || []} />
								</div>
								<div className={bem.element('chart-card')}>
									<h4 className={bem.element('chart-title')}>Динамика по годам</h4>
									<YearsChart chartData={category.stats?.years || []} />
								</div>
								{category.key === 'episodes' ? (
									<div className={bem.element('chart-card')}>
										<h4 className={bem.element('chart-title')}>Динамика сезонов по годам</h4>
										<YearsChart chartData={category.stats?.season_years || []} />
									</div>
								) : null}
							</div>
						</section>
					))}
			</div>
		</div>
	);
}

export default StatisticsBlock;
