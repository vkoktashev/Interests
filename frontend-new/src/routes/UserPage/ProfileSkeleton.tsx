import {useBem} from 'application/hooks';
import {Block, CollectionCardsSkeleton, Lines, Rows, Skeleton} from 'ui/Skeleton/Skeleton';

import './profile-skeleton.scss';

interface TabProps {
	tab: string,
	table?: boolean,
}

export function ProfileTabSkeleton({tab, table}: TabProps) {
	const bem = useBem('profile-skeleton');
	const collections = useBem('profile-collections');
	if (tab === 'collections') {
		return <CollectionCardsSkeleton className={collections.element('grid')} />;
	}
	if (tab === 'stats') {
		return (
			<Skeleton className={bem.element('charts')}
				label='Загрузка статистики'>
				{[1, 2, 3, 4].map(key => (
					<div key={key}>
						<Block height={24}
							width='45%' />
						<Lines count={2} />
						<Block height={210} />
					</div>
				))}
			</Skeleton>
		);
	}
	if (tab === 'feed' || tab === 'friends') {
		return <Skeleton label='Загрузка ленты'><Rows /></Skeleton>;
	}
	const people = tab === 'people';
	return (
		<Skeleton className={bem.block()}
			label='Загрузка списка'>
			<div className={bem.element('toolbar')}>
				<Block height={44} />
				<Block height={44} />
			</div>
			{table && !people
				? <Rows variant='table'
					count={10} />
				: (
					<div className={bem.element(people ? 'people' : 'tiles')}>
						{Array.from({length: 10}, (_, index) => people
							? <Rows key={index}
								count={1} />
							: (
								<div key={index}>
									<Block ratio='2 / 3' />
									<Lines count={2} />
								</div>
							))}
					</div>
				)}
		</Skeleton>
	);
}

export default function ProfileSkeleton({tab, table}: TabProps) {
	const page = useBem('user-page');
	const header = useBem('user-header');
	const bem = useBem('profile-skeleton');
	return (
		<Skeleton className={page.block()}
			label='Загрузка профиля'>
			<div className={header.block()}>
				<div className={header.element('identity')}>
					<Block className={header.element('avatar')}
						round />
					<div className={bem.element('name')}>
						<Block width='60%'
							height={28} />
						<Lines count={2} />
					</div>
				</div>
				<div className={header.element('stats')}>
					{Array.from({length: 6}, (_, i) => (
						<div key={i}>
							<Block width={42}
								height={22} />
							<Lines count={1} />
						</div>
					))}
				</div>
			</div>
			<div className={bem.element('tabs')}>
				{Array.from({length: 8}, (_, i) => <Block key={i}
					height={32} />)}
			</div>
			<ProfileTabSkeleton tab={tab}
				table={table} />
		</Skeleton>
	);
}
