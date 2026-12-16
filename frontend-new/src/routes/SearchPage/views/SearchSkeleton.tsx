import {useBem} from 'application/hooks';
import {Block, Lines, Rows, Skeleton} from 'ui/Skeleton/Skeleton';

interface SearchSkeletonProps {
	label: string,
	users: boolean,
	preview?: boolean,
}

export default function SearchSkeleton({label, users, preview}: SearchSkeletonProps) {
	const list = useBem('search-results-list');
	if (users && !preview) {
		return (
			<Skeleton label={label}>
				<Rows variant='users'
					count={8} />
			</Skeleton>
		);
	}

	return (
		<Skeleton label={label}>
			<ul className={list.block({posters: true})}>
				{Array.from({length: preview ? 8 : 10}, (_, index) => (
					<li key={index}>
						<Block ratio={users ? '1' : '2 / 3'}
							round={users} />
						<Lines count={preview ? 2 : 4} />
					</li>
				))}
			</ul>
		</Skeleton>
	);
}
