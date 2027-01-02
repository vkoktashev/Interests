import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {Block, Lines, Rows, Skeleton} from 'ui/Skeleton/Skeleton';

import './media-skeleton.scss';

import type {ReactNode} from 'react';

export function TrackingSkeleton({compact = false, className}: {compact?: boolean, className?: string}) {
	const bem = useBem('tracking-skeleton');
	return (
		<Skeleton className={bem(bem.block(), className)}
			label='Загрузка оценок и отзывов'>
			<div>
				{!compact && <Block height={44} />}
				<Block width={240}
					height={26} />
				<Block className={bem.element('editor')} />
			</div>
			<div>
				<Block width={208}
					height={32} />
				<Rows variant='reviews'
					count={3} />
			</div>
		</Skeleton>
	);
}

export function TrackingContent({loading, children}: {loading: boolean, children: ReactNode}) {
	return loading ? <TrackingSkeleton /> : <>{children}</>;
}

const labels = {
	'game-page': 'Загрузка игры',
	'movie-page': 'Загрузка фильма',
	'show-page': 'Загрузка сериала',
};

export default function MediaSkeleton({page}: {page: keyof typeof labels}) {
	const layout = useBem(page);
	const bem = useBem('media-skeleton');
	const user = useSelector(getUser);
	return (
		<Skeleton className={layout.block()}
			label={labels[page]}>
			<div className={layout.element('intro')}>
				<Block className={layout.element('poster')} />
				<div className={layout.element('identity')}>
					<Block width='78%'
						height={36} />
					<Lines count={2} />
				</div>
				<div className={layout.element('details')}>
					<Lines count={page === 'game-page' ? 3 : 5} />
					<div className={bem.element('facts')}>
						<Lines count={4} />
						<Lines count={4} />
					</div>
					<Block width='30%'
						height={20} />
				</div>
				<div className={layout.element('tracking')}>
					{user
						? <TrackingSkeleton />
						: <Block width={640}
							height={44} />}
				</div>
			</div>
			{page === 'show-page'
				? <Rows variant='table'
					count={4} />
				: (
					<div className={bem.element('strip')}>
						{Array.from({length: 8}, (_, index) => <Block key={index}
							ratio='4 / 5' />)}
					</div>
				)}
		</Skeleton>
	);
}
