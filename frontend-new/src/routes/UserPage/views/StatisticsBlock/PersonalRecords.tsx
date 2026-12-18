import {useBem} from 'application/hooks';
import MediaTile from 'shared/MediaTile/MediaTile';
import formatDuration from 'shared/formatDuration';
import pluralizeRu from 'shared/pluralizeRu';
import {formatNumber} from './chartConfig';
import type {IMediaRecord, IUserStats} from './types';

const labels = {
	game_hours: 'Больше всего часов в игре',
	movie_minutes: 'Самый длинный фильм',
	show_minutes: 'Больше всего времени за сериалом',
	oldest: 'Самый ранний год выхода',
	movie_views: 'Больше всего просмотров',
};

function recordValue({kind, value}: IMediaRecord) {
	switch (kind) {
		case 'game_hours': return `${formatNumber(value)} ч`;
		case 'movie_minutes':
		case 'show_minutes': return formatDuration(value);
		case 'oldest': return `${value} г.`;
		case 'movie_views': return `${value} ${pluralizeRu(value, 'просмотр', 'просмотра', 'просмотров')}`;
	}
}

export default function PersonalRecords({stats}: {stats: IUserStats}) {
	const bem = useBem('stats-block');
	const {records} = stats;
	if (!records?.length) return null;
	return (
		<section className={bem.element('panel')}>
			<h3>Личные рекорды</h3>
			<ul className={bem.element('records')}>
				{records.map(record => (
					<MediaTile key={record.kind}
						title={record.title}
						poster={record.poster}
						to={`/${record.type}/${encodeURIComponent(record.id)}`}
						detail={recordValue(record)}
						comment={labels[record.kind]}
					/>
				))}
			</ul>
		</section>
	);
}
