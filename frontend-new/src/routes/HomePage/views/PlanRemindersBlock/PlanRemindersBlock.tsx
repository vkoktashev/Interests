import {usePlanRemindersQuery} from 'api/discoveryApi';
import {useBem} from 'application/hooks';
import MediaTile from 'shared/MediaTile/MediaTile';
import {Block, Skeleton} from 'ui/Skeleton/Skeleton';

const kinds = {game: 'Игра', movie: 'Фильм', show: 'Сериал'};
const dateFormat = new Intl.DateTimeFormat('ru-RU', {day: 'numeric', month: 'short', year: 'numeric'});

export default function PlanRemindersBlock() {
	const bem = useBem('home-page');
	const {currentData: titles, isLoading, isError, refetch} = usePlanRemindersQuery(undefined, {
		refetchOnMountOrArgChange: true,
	});
	if (!isLoading && !isError && !titles?.length) {return null;}

	return (
		<section className={bem.element('section', {media: true})} aria-labelledby='plan-reminders-title'>
			<header className={bem.element('section-head')}>
				<h2 id='plan-reminders-title' className={bem.element('section-title')}>Всё ещё в планах</h2>
			</header>
			{isLoading ? (
				<Skeleton className={bem.element('plans')} label='Загрузка планов'>
					{Array.from({length: 6}, (_, i) => <Block key={i} ratio='2 / 3' />)}
				</Skeleton>
			) : isError && !titles?.length ? (
				<button type='button' className={bem.element('hero-action')} onClick={() => refetch()}>
					Не удалось загрузить планы. Повторить
				</button>
			) : (
				<ul className={bem.element('plans')}>
					{titles.map(({type, id, name, poster, planned_at}) => (
						<MediaTile
							key={type + id}
							title={name}
							poster={poster}
							to={'/' + type + '/' + id}
							detail={kinds[type]}
							comment={'С ' + dateFormat.format(new Date(planned_at + 'T00:00:00'))}
						/>
					))}
				</ul>
			)}
		</section>
	);
}
