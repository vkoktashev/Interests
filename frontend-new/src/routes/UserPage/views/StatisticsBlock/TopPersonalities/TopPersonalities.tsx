import {useState} from 'react';
import {LuChevronDown, LuHeart} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_MOVIE, ROUTE_PERSON, ROUTE_SHOW, ROUTE_STUDIO} from 'routing/paths';
import pluralizeRu from 'shared/pluralizeRu';
import RequestState from 'ui/RequestState/RequestState';

import {useLikedWorksQuery} from '../../../profileApi';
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

interface IWorksProps {
	userId: number;
	type: Exclude<TPersonalityTopType, 'studios'>;
	personId: number;
	onNavigate?: () => void;
}

function LikedWorks({userId, type, personId, onNavigate}: IWorksProps) {
	const bem = useBem('top-personalities');
	const {currentData: works, isError, refetch} = useLikedWorksQuery({userId, type, personId});
	if (isError) {
		return <RequestState status='error' message='Не удалось загрузить работы' onRetry={refetch} />;
	}
	if (!works) {
		return <div role='status'>Загрузка работ…</div>;
	}
	if (!works.length) {
		return <div>Нет отмеченных работ</div>;
	}
	return (
		<ul className={bem.element('movies')}>
			{works.map(work => {
				const isShow = work.type === 'show';
				const href = isShow
					? getRouteHref(ROUTE_SHOW, {showId: work.id})
					: getRouteHref(ROUTE_MOVIE, {movieId: work.id});
				return (
					<li key={work.type + work.id}>
						<Link to={href} onClick={onNavigate}>
							{work.name}
							<span className={bem.element('year')}>
								{isShow ? 'Сериал' : 'Фильм'}{work.year && ' · ' + work.year}
							</span>
						</Link>
					</li>
				);
			})}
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
					const open = expanded === item.id;
					return (
						<li className={bem.element('row')} key={item.id}>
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
										aria-label={item.name + ', ' + item.likes + ' ' + pluralizeRu(item.likes, 'лайк', 'лайка', 'лайков') + '. ' + (open ? 'Скрыть работы' : 'Показать работы')}
										title={open ? 'Скрыть работы' : 'За какие работы'}
										onClick={() => setExpanded(open ? null : item.id)}>
										<LuHeart aria-hidden fill='currentColor' />
										{item.likes}
										<LuChevronDown aria-hidden />
									</button>
									{open && (
										<div className={bem.element('details')}>
											<LikedWorks userId={userId}
												type={topType}
												personId={item.id}
												onNavigate={onNavigate} />
										</div>
									)}
								</>
							)}
							{'points' in item && (
								<>
									<Link className={bem.element('name')}
										to={getRouteHref(ROUTE_STUDIO, {studioId: item.id})}
										onClick={onNavigate}>
										{item.name}
									</Link>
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
