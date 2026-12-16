import {selectUnwatched} from 'api/discoveryApi';
import {useSelector} from 'application/hooks';

export default function SeriesCount({className, limit = 999}: {className: string, limit?: number}) {
	const shows = useSelector(state => selectUnwatched(state).data);
	const count = shows?.reduce((total, show) => show.seasons.reduce(
		(sum, season) => sum + season.episodes.length, total,
	), 0);
	if (!count) {
		return null;
	}

	return (
		<span className={className} title={String(count)} aria-label={`Непросмотренных серий: ${count}`}>
			{count > limit ? `${limit}+` : count}
		</span>
	);
}
