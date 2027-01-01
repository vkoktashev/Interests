import {useState} from 'react';
import {useCommunityPicksQuery} from 'api/discoveryApi';
import MediaRanking from 'shared/MediaRanking/MediaRanking';
import type {TMediaType} from 'shared/mediaStatus';

const PAGE_SIZE = 50;

export default function CommunityPicksPage() {
	const [active, setActive] = useState<TMediaType>('game');
	const [pages, setPages] = useState({game: 1, movie: 1, show: 1});
	const page = pages[active];
	const {currentData, isFetching, isError, refetch} = useCommunityPicksQuery({
		type: active, page, pageSize: PAGE_SIZE,
	});

	return (
		<MediaRanking
			title='Выбор пользователей Interests'
			helpTitle='Как считается рейтинг'
			help={<>По формуле IMDb к оценкам тайтла добавляются две оценки со средним баллом по категории.
						Чем больше оценок, тем ближе рейтинг к среднему баллу тайтла.
						При равенстве выше стоит {active === 'game' ? 'игра с большим Metascore' : 'тайтл с большей оценкой TMDB'}.</>}
			active={active}
			onChange={setActive}
			items={currentData?.results.map(item => ({
				...item,
				vote_average: item.weighted_score,
				vote_count: item.ratings_count,
				community: {average: item.average_user_score, platform: item.platform_score},
			})) ?? []}
			isFetching={isFetching}
			isError={isError}
			refetch={refetch}
			pagination={{
				total: currentData?.count ?? 0, page, pageSize: PAGE_SIZE,
				onChange: next => setPages(prev => ({...prev, [active]: next})),
			}}
		/>
	);
}
