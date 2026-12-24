import {useState} from 'react';
import {LuChevronDown, LuHeart} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_MOVIE, ROUTE_PERSON} from 'routing/paths';
import pluralizeRu from 'shared/pluralizeRu';
import RequestState from 'ui/RequestState/RequestState';

import {useLikedMoviesQuery} from '../../../profileApi';
import './top-personalities.scss';

import type {TPersonalityTopType} from '../../../profileApi';
import type {IPersonalityScoreStat} from '../types';

interface ITopPersonalitiesProps {
	userId: number;
	topType: TPersonalityTopType;
	chartData: IPersonalityScoreStat[];
	emptyLabel: string;
	offset?: number;
	onOpenFull?: () => void;
	onNavigate?: () => void;
}

interface IMoviesProps {
	userId: number;
	type: Exclude<TPersonalityTopType, 'studios'>;
	personId: number;
	onNavigate?: () => void;
}

function LikedMovies({userId, type, personId, onNavigate}: IMoviesProps) {
	const bem = useBem('top-personalities');
	const {currentData: movies, isError, refetch} = useLikedMoviesQuery({userId, type, personId});
	if (isError) {
		return <RequestState status='error' message='Не удалось загрузить фильмы' onRetry={refetch} />;
	}
	if (!movies) {
		return <div role='status'>Загрузка фильмов…</div>;
	}
	if (!movies.length) {
		return <div>Нет отмеченных фильмов</div>;
	}
	return (
		<ul className={bem.element('movies')}>
			{movies.map(movie => (
				<li key={movie.id}>
					<Link to={getRouteHref(ROUTE_MOVIE, {movieId: movie.id})}
						onClick={onNavigate}>
						{movie.name}
						{movie.year && <span className={bem.element('year')}>{movie.year}</span>}
					</Link>
				</li>
			))}
		</ul>
	);
}

export default function TopPersonalities({
	userId, topType, chartData, emptyLabel, offset = 0, onOpenFull, onNavigate,
}: ITopPersonalitiesProps) {
	const bem = useBem('top-personalities');
	const stats = useBem('stats-block');
	const [expanded, setExpanded] = useState<number | null>(null);
	if (!chartData.length) {
		return <div className={stats.element('empty')}>{emptyLabel}</div>;
	}
	return (
		<>
			<ol className={bem.block()} start={offset + 1}>
				{chartData.map((item, index) => {
					const rank = offset + index + 1;
					const open = 'id' in item && expanded === item.id;
					return (
						<li className={bem.element('row')} key={'id' in item ? item.id : item.name}>
							<span className={bem.element('rank', {first: rank === 1})}>{rank}</span>
							{'likes' in item && topType !== 'studios' && (
								<>
									<Link className={bem.element('name')}
										to={getRouteHref(ROUTE_PERSON, {personId: item.id})}
										onClick={onNavigate}>
										{item.name}
									</Link>
									<button type='button'
										className={bem.element('likes')}
										aria-expanded={open}
										aria-label={item.name + ', ' + item.likes + ' ' + pluralizeRu(item.likes, 'лайк', 'лайка', 'лайков') + '. ' + (open ? 'Скрыть фильмы' : 'Показать фильмы')}
										title={open ? 'Скрыть фильмы' : 'За какие фильмы'}
										onClick={() => setExpanded(open ? null : item.id)}>
										<LuHeart aria-hidden fill='currentColor' />
										{item.likes}
										<LuChevronDown aria-hidden />
									</button>
									{open && (
										<div className={bem.element('details')}>
											<LikedMovies userId={userId}
												type={topType}
												personId={item.id}
												onNavigate={onNavigate} />
										</div>
									)}
								</>
							)}
							{'points' in item && (
								<>
									<span>{item.name}</span>
									<span className={bem.element('points')}>
										{item.points} {pluralizeRu(item.points, 'балл', 'балла', 'баллов')}
									</span>
								</>
							)}
						</li>
					);
				})}
			</ol>
			{onOpenFull && (
				<button type='button' className={stats.element('personalities-all')} onClick={onOpenFull}>
					Открыть полный топ
				</button>
			)}
		</>
	);
}
