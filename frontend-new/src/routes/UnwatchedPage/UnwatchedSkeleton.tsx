import {useBem} from 'application/hooks';
import {Skeleton} from 'ui/Skeleton/Skeleton';

export default function UnwatchedSkeleton() {
	const bem = useBem('UnwatchedPage');
	const show = useBem('UnwatchedShow');
	const episode = useBem('UnwatchedEpisode');

	return (
		<Skeleton label='Загрузка непросмотренных серий'>
			<div className={show.block()} aria-hidden='true'>
				<div className={show.element('head')}>
					<span className={bem(show.element('poster'), bem.element('placeholder'))} />
					<div>
						<span className={bem.element('placeholder', {title: true})} />
						<span className={bem.element('placeholder', {meta: true})} />
						<div className={show.element('progress')}>
							<span className={show.element('track')} />
						</div>
					</div>
				</div>
				<div className={show.element('seasons')}>
					<div className={bem.element('skeleton-season')}>
						<span className={bem.element('placeholder', {check: true})} />
						<span className={bem.element('placeholder', {title: true})} />
					</div>
					{[1, 2, 3].map(row => (
						<div
							key={row}
							className={episode.block()}
						>
							<span className={bem(episode.element('select'), bem.element('placeholder', {check: true}))} />
							<span className={bem(episode.element('code'), bem.element('placeholder', {code: true}))} />
							<span className={bem(episode.element('name'), bem.element('placeholder', {title: true}))} />
							<span className={bem(episode.element('date'), bem.element('placeholder', {meta: true}))} />
						</div>
					))}
				</div>
			</div>
		</Skeleton>
	);
}
