import {LuHeart} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_PERSON} from 'routing/paths';

import './movie-credit-likes.scss';

export interface IMovieCreditLikes {
	actor_likes?: Record<string, string> | null;
	director_likes?: Record<string, string> | null;
}

interface IProps {
	likes: IMovieCreditLikes;
	className?: string;
	onNavigate?: () => void;
}

const roles = [
	['director_likes', 'За режиссуру'],
	['actor_likes', 'За актёрскую игру'],
] as const;

export default function MovieCreditLikes({likes, className, onNavigate}: IProps) {
	const bem = useBem('movie-credit-likes');
	return roles.map(([key, label]) => {
		const people = Object.entries(likes[key] || {});
		if (!people.length) {
			return null;
		}
		return (
			<span key={key} className={bem(bem.block(), className)}>
				<LuHeart aria-hidden
					fill='currentColor' />
				{label} ·{' '}
				{people.map(([personId, name], index) => (
					<span key={personId}>
						{index > 0 && ', '}
						<Link to={getRouteHref(ROUTE_PERSON, {personId})}
							onClick={onNavigate}>{name}</Link>
					</span>
				))}
			</span>
		);
	});
}
