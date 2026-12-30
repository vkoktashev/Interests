import {useState} from 'react';
import {LuCircleCheck, LuGamepad2, LuLayers, LuLockKeyhole} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_COLLECTION} from 'routing/paths';
import './collection-card.scss';

interface ICollectionCover {
	type: 'game' | 'movie' | 'show';
	name: string;
	url: string;
}

interface ICollectionCounts {
	games: number;
	movies: number;
	shows: number;
}

export interface ICollection {
	id: number;
	title: string;
	description?: string;
	author: {
		id: number | null;
		username: string;
		is_system?: boolean;
	};
	privacy: 'public' | 'private';
	created_at: string;
	updated_at: string;
	counts: ICollectionCounts;
	covers: ICollectionCover[];
	progress?: ICollectionProgress;
}

interface ICollectionProgress {
	completed: number;
	total: number;
	percent: number | null;
}

const COUNT_LABELS = {
	movies: ['фильм', 'фильма', 'фильмов'],
	games: ['игра', 'игры', 'игр'],
	shows: ['сериал', 'сериала', 'сериалов'],
};
function getCountLabel(count: number, forms: string[]) {
	const lastTwoDigits = count % 100;
	const lastDigit = count % 10;
	let formIndex = 2;

	if (lastTwoDigits < 11 || lastTwoDigits > 14) {
		if (lastDigit === 1) {
			formIndex = 0;
		} else if (lastDigit >= 2 && lastDigit <= 4) {
			formIndex = 1;
		}
	}

	return `${count} ${forms[formIndex]}`;
}

export function getCollectionSummary(counts: ICollectionCounts) {
	const parts = [
		counts.movies ? getCountLabel(counts.movies, COUNT_LABELS.movies) : '',
		counts.games ? getCountLabel(counts.games, COUNT_LABELS.games) : '',
		counts.shows ? getCountLabel(counts.shows, COUNT_LABELS.shows) : '',
	].filter(Boolean);

	return parts.length ? parts.join(', ') : 'Пока без контента';
}

function Cover({cover}: {cover: ICollection['covers'][number]}) {
	const bem = useBem('collection-preview');
	const [failed, setFailed] = useState(false);

	return (
		<div className={bem.element('poster')}>
			{cover.url && !failed ? (
				<img src={cover.url} loading='lazy' alt='' onError={() => setFailed(true)} />
			) : (
				<div className={bem.element('fallback')}>
					{cover.type === 'game' ? <LuGamepad2 /> : <LuLayers />}
					<span>{cover.name}</span>
				</div>
			)}
		</div>
	);
}

function CollectionArt({covers, strip}: {covers: ICollection['covers']; strip?: boolean}) {
	const bem = useBem('collection-preview');

	return (
		<div className={bem.element('art', {strip})} aria-hidden='true'>
			{!strip && covers[0]?.url && <img className={bem.element('backdrop')} src={covers[0].url} loading='lazy' alt='' />}
			{covers.length ? (strip ? covers.slice(0, 3) : covers).map((cover, index) => (
				<Cover key={`${index}-${cover.url}`} cover={cover} />
			)) : <LuLayers size={40} />}
		</div>
	);
}

interface ICollectionCardProps {
	collection: ICollection;
	progressUserId?: number | string;
	strip?: boolean;
}

export default function CollectionCard({collection, progressUserId, strip}: ICollectionCardProps) {
	const bem = useBem('collection-preview');
	const {author, covers, description, id, privacy, progress, title} = collection;
	const complete = !!progress?.total && progress.completed === progress.total;
	const url = getRouteHref(ROUTE_COLLECTION, {collectionId: id, progressUserId}, true);

	return (
		<Link to={url} className={bem.block({complete})}>
			<CollectionArt covers={covers} strip={strip} />
			<div className={bem.element('body')}>
				<h3 className={bem.element('title')}>
					{privacy === 'private' && <LuLockKeyhole aria-label='Приватная подборка' />}
					{title}
				</h3>
				<p className={bem.element('meta')}>
					{getCollectionSummary(collection.counts)}
					{progressUserId !== undefined && author.id !== progressUserId && ' · ' + author.username}
				</p>
				{description?.trim() && <p className={bem.element('description')}>{description}</p>}
				{!!progress?.total && progress.percent !== null && (
					<div className={bem.element('progress')}>
						<span>{progress.completed} из {progress.total}</span>
						<strong>{complete && <LuCircleCheck aria-hidden='true' />}{progress.percent}%</strong>
						<div className={bem.element('track')}>
							<div style={{width: progress.percent + '%'}} />
						</div>
					</div>
				)}
			</div>
		</Link>
	);
}
