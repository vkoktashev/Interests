import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import RatingStar from 'shared/Rating/RatingStar';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_USER} from 'routing/paths';

import {getDefaultAvatarUrl} from '../avatar';
import formatHours from '../formatHours';
import MovieCreditLikes, {type IMovieCreditLikes} from './MovieCreditLikes';

export interface MediaReviewInfo extends IMovieCreditLikes {
	user: {
		id: number | string,
		username: string,
		avatar?: string,
		image?: string,
		gender?: 'male' | 'female',
	},
	status?: string,
	spent_time?: number,
	score?: number,
	review?: string,
	last_updated?: string,
}

interface MediaReviewProps {
	info: MediaReviewInfo,
	onRead?: () => void,
	onClose?: () => void,
}

function formatDate(value?: string) {
	if (!value) {
		return '';
	}
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return '';
	}
	const today = new Date();
	return date.toLocaleDateString('ru-RU', {
		day: 'numeric',
		month: 'short',
		year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
	});
}

export default function MediaReview({info, onRead, onClose}: MediaReviewProps) {
	const bem = useBem('media-review');
	const {user, status, score, last_updated: updated} = info;
	const avatar = user.avatar || user.image || getDefaultAvatarUrl(user.username || user.id, user.gender);
	const review = info.review?.trim() || '';
	const compact = review.replace(/\s+/g, ' ');
	const shortened = onRead && compact.length > 64;
	const time = info.spent_time > 0 ? formatHours(info.spent_time, {fractionDigits: 1}) : null;
	const meta = [status, time, formatDate(updated)].filter(Boolean)
		.join(' · ');

	return (
		<li className={bem.block()}>
			<Link
				className={bem.element('author')}
				to={getRouteHref(ROUTE_USER, {userId: user.id})}
				onClick={onClose}
			>
				<img
					src={avatar}
					alt=''
					loading='lazy'
				/>
				<span>{user.username}</span>
			</Link>
			{meta && <span className={bem.element('meta')}>{meta}</span>}
			{typeof score === 'number' && score > 0 && (
				<span className={bem.element('score')}>
					<RatingStar />
					<strong>{score}</strong>/10
				</span>
			)}
			{review && (
				<div className={bem.element('body')}>
					{shortened
						? (
							<button
								type='button'
								aria-haspopup='dialog'
								onClick={onRead}
							>
								<span>{compact.slice(0, 64)}…</span>
								Читать
							</button>
						)
						: <p>{onRead ? compact : review}</p>}
				</div>
			)}
			<MovieCreditLikes
				likes={info}
				className={bem.element('likes')}
				onNavigate={onClose}
			/>
		</li>
	);
}
