import {selectNavigationCounts} from 'api/discoveryApi';
import {useSelector} from 'application/hooks';

const labels = {
	unwatched: 'Непросмотренных серий',
	calendar: 'Релизов сегодня',
	friends: 'Новых записей друзей',
};

interface IProps {
	kind: keyof typeof labels;
	className: string;
	compact?: boolean;
}

export default function NavigationCount({kind, className, compact}: IProps) {
	const count = useSelector(state => selectNavigationCounts(state).data?.[kind]);
	if (count == null || (!count && kind !== 'unwatched')) return null;

	const label = `${labels[kind]}: ${count}`;
	return (
		<span className={className} title={label} aria-label={label}>
			{compact && count > 99 ? '99+' : count}
		</span>
	);
}
