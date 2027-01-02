import {Fragment} from 'react';
import {LuClock} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import RatingStar from 'shared/Rating/RatingStar';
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
	const verb = (male: string, feminine = male + 'а') => (female ? feminine : male);
	const noun = nouns[kind];
	if (changes.director_likes || changes.actor_likes) {
		if (changes.liked === false) {
			return verb('Снял', 'Сняла') + (changes.director_likes ? ' лайк за режиссуру' : ' лайк за актёрскую игру');
		}
		return verb('Оценил') + (changes.director_likes ? ' режиссуру' : ' актёрскую игру');
	}
	if (changes.review) {
		const verbText = changes.review.to ? verb('Оставил') : verb('Удалил');
		if (kind === 'season' || kind === 'episode') {
			return verbText + ' отзыв на';
		}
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
		return changes.is_following.to
			? verb('Подписался', 'Подписалась') + ' на пользователя'
			: verb('Отписался', 'Отписалась') + ' от пользователя';
	}
	if (changes.score) {
		if (kind === 'episode') {
			if (changes.score.to === 0) {
				return verb('Посмотрел');
			}
			if (changes.score.to < 0) {
				return verb('Не смотрел');
			}
			return verb('Оценил');
		}
		if (kind === 'season') {
			return changes.score.to > 0 ? verb('Оценил') : verb('Убрал') + ' оценку за';
		}
		return changes.score.to > 0 ? verb('Оценил') + ' ' + noun : verb('Убрал') + ' оценку у ' + ({
			game: 'игры', movie: 'фильма', show: 'сериала', season: 'сезона', episode: 'серии', user: '', person: '',
		})[kind];
	}
	switch (changes.status?.to) {
		case 'going':
			return verb('Добавил') + ' в планы ' + noun;
		case 'playing':
			return verb('Начал') + ' играть в';
		case 'watching':
			return verb('Начал') + ' смотреть сериал';
		case 'stopped':
			return kind === 'game' ? verb('Забросил') + ' игру' : verb('Перестал') + ' смотреть ' + noun;
		case 'not watched':
			return verb('Снял', 'Сняла') + ' отметку о просмотре ' + (kind === 'movie' ? 'фильма' : 'сериала');
	}
	return describeActivity(event, changes);
}

function renderTarget(event: IActivityEvent, item: IActivityItem) {
	const {target, changes} = item;
	const href = targetHref(event.target_type, target);
	const credit = changes.director_likes || changes.actor_likes;
	if (credit) {
		return (
			<>
				{Object.entries(credit).map(([id, name], index) => (
					<Fragment key={id}>
						{index > 0 && ', '}
						<Link to={getRouteHref(ROUTE_PERSON, {personId: Number(id)})}>{name}</Link>
					</Fragment>
				))}
				{event.target_type === 'show' ? ' в сериале ' : ' в фильме '}
				{href ? <Link to={href}>{target.name}</Link> : target.name}
			</>
		);
	}
	if (event.target_type === 'episode' && target.season_number != null && target.episode_number != null) {
		const episodeLabel = `${target.episode_number} серию ${target.season_number} сезона`;
		const showHref = targetHref('show', target);
		return (
			<>
				{href ? <Link to={href}>{episodeLabel}</Link> : episodeLabel}
				{' сериала '}
				{showHref ? <Link to={showHref}>{target.name}</Link> : target.name}
			</>
		);
	}
	if (event.target_type === 'season' && target.season_number != null) {
		const seasonLabel = `${target.season_number} сезон`;
		const showHref = targetHref('show', target);
		return (
			<>
				{href ? <Link to={href}>{seasonLabel}</Link> : seasonLabel}
				{' сериала '}
				{showHref ? <Link to={showHref}>{target.name}</Link> : target.name}
			</>
		);
	}
	return href ? <Link to={href}>{target.name}</Link> : target.name;
}

export default function CompactAction({event, item, showAuthor}: IProps) {
	const bem = useBem('compact-row');
	const {changes} = item;
	const action = actionText(event, changes);
	const {user} = event;
	return (
		<span className={bem.element('content')}>
			{showAuthor && (
				<>
					<Link to={getRouteHref(ROUTE_USER, {userId: user.id})}>{user.username}</Link>
					{' '}
				</>
			)}
			{showAuthor ? action.charAt(0).toLowerCase() + action.slice(1) : action}{' '}
			{renderTarget(event, item)}
			{changes.score && changes.score.to > 0 && <> <span className={bem.element('score')}><RatingStar />{changes.score.to}</span></>}
			{changes.spent_time && (
				<>
					{' '}
					<span className={bem.element('hours')}>
						<LuClock aria-hidden />
						{formatHours(changes.spent_time.to)}
					</span>
				</>
			)}
			{changes.review?.to && <>: <span className={bem.element('review')}>«{changes.review.to}»</span></>}
		</span>
	);
}
