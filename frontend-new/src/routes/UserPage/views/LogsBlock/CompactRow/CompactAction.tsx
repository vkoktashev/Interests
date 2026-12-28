import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_PERSON, ROUTE_USER} from 'routing/paths';
import formatHours from 'shared/formatHours';

import {describeActivity, targetHref} from '../ActivityCard/formatActivity';

import type {IActivityEvent, IActivityItem} from '../../../profileApi';

interface IProps {
	event: IActivityEvent,
	item: IActivityItem,
	showAuthor: boolean,
}

const nouns = {
	game: 'игру',
	movie: 'фильм',
	show: 'сериал',
	season: 'сезон',
	episode: 'серию',
	person: '',
	user: 'пользователя',
};

function actionText(event: IActivityEvent, changes: IActivityItem['changes']) {
	const kind = event.target_type;
	const female = event.user.gender === 'female';
	const verb = (male: string, feminine = male + 'а') => female ? feminine : male;
	const noun = nouns[kind];
	if (changes.director_likes || changes.actor_likes) {
		const action = changes.liked === false ? verb('Снял', 'Сняла') + ' лайк' : verb('Поставил') + ' лайк';
		return action + (changes.director_likes ? ' за режиссуру в фильме' : ' за актёрскую игру в фильме');
	}
	if (changes.review) {
		const verbText = changes.review.to ? verb('Оставил') : verb('Удалил');
		return verbText + (kind === 'game' ? ' отзыв об ' : ' отзыв о ') +
			({game: 'игре', movie: 'фильме', show: 'сериале', season: 'сезоне', episode: 'серии', user: '', person: ''}[kind]);
	}
	if (changes.spent_time) {
		return verb('Обновил') + ' время игры';
	}
	if (changes.episodes) {
		if (changes.episodes.to < 0) {
			return verb('Снял', 'Сняла') + ' отметку о просмотре серий (' + Math.abs(changes.episodes.to) + ') сериала';
		}
		return describeActivity(event, changes) + ' сериала';
	}
	if (changes.is_following) {
		return changes.is_following.to ? verb('Подписался', 'Подписалась') + ' на пользователя'
			: verb('Отписался', 'Отписалась') + ' от пользователя';
	}
	if (changes.score) {
		if (kind === 'episode' && changes.score.to <= 0) {
			return changes.score.to === 0 ? verb('Посмотрел') + ' серию' : verb('Снял', 'Сняла') + ' отметку о просмотре серии';
		}
		return changes.score.to > 0 ? verb('Оценил') + ' ' + noun : verb('Убрал') + ' оценку у ' + ({
			game: 'игры', movie: 'фильма', show: 'сериала', season: 'сезона', episode: 'серии', user: '', person: '',
		})[kind];
	}
	switch (changes.status?.to) {
		case 'going':
			return kind === 'game' ? 'Будет играть в' : 'Будет смотреть ' + noun;
		case 'playing':
			return 'Играет в';
		case 'stopped':
			return kind === 'game' ? verb('Забросил') + ' игру' : verb('Перестал') + ' смотреть ' + noun;
		case 'not watched':
			return verb('Снял', 'Сняла') + ' отметку о просмотре ' + (kind === 'movie' ? 'фильма' : 'сериала');
	}
	return describeActivity(event, changes);
}

export default function CompactAction({event, item, showAuthor}: IProps) {
	const bem = useBem('compact-row');
	const {target, changes} = item;
	const href = targetHref(event.target_type, target);
	const action = actionText(event, changes);
	const credit = changes.director_likes || changes.actor_likes;
	const {user} = event;
	const label = [
		target.name,
		target.season_number != null && 'сезон ' + target.season_number,
		target.episode_number != null && 'серия ' + target.episode_number,
	].filter(Boolean).join(' · ');
	return (
		<span className={bem.element('content')}>
			{showAuthor && <><Link to={getRouteHref(ROUTE_USER, {userId: user.id})}>{user.username}</Link>{' '}</>}
			{showAuthor ? action.charAt(0).toLowerCase() + action.slice(1) : action}{' '}
			{href ? <Link to={href}>{label}</Link> : label}
			{changes.score && changes.score.to > 0 && <> <span className={bem.element('score')}>☆ {changes.score.to}</span></>}
			{changes.spent_time && <> · {formatHours(changes.spent_time.to)}</>}
			{changes.review?.to && <> <span className={bem.element('review')}>«{changes.review.to}»</span></>}
			{credit && Object.entries(credit).map(([id, name]) => (
				<span key={id}> · <Link to={getRouteHref(ROUTE_PERSON, {personId: Number(id)})}>{name}</Link></span>
			))}
		</span>
	);
}
