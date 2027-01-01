import {useState} from 'react';
import {useTrendingQuery} from 'api/discoveryApi';
import MediaRanking from 'shared/MediaRanking/MediaRanking';
import type {TMediaType} from 'shared/mediaStatus';

export default function TrendingPage() {
	const [active, setActive] = useState<TMediaType>('game');
	const {currentData, isFetching, isError, refetch} = useTrendingQuery(active);

	return (
		<MediaRanking
			title='Тренды'
			helpTitle='Как формируются тренды'
			help={active === 'game'
				? 'Игры отсортированы по посещаемости их страниц на IGDB. Справа показана оценка IGDB по десятибалльной шкале.'
				: 'Фильмы и сериалы расположены в порядке дневного списка трендов TMDB. Справа показана средняя оценка пользователей TMDB.'}
			active={active}
			onChange={setActive}
			items={currentData ?? []}
			isFetching={isFetching}
			isError={isError}
			refetch={refetch}
		/>
	);
}
