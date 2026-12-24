import {getRouteHref} from 'routing/navigation';
import {
	ROUTE_GAME,
	ROUTE_MOVIE,
	ROUTE_PERSON,
	ROUTE_SHOW,
	ROUTE_SHOW_EPISODE,
	ROUTE_SHOW_SEASON,
	ROUTE_USER,
} from 'routing/paths';

import type {IActivityEvent, IActivityItem, IActivityTarget} from '../../../profileApi';

type TKind = IActivityEvent['target_type'];

export function targetHref(kind: TKind, target: IActivityTarget) {
	const {id, season_number, episode_number} = target;
	switch (kind) {
		case 'game':
			return id ? getRouteHref(ROUTE_GAME, {gameId: id}) : undefined;
		case 'movie':
			return getRouteHref(ROUTE_MOVIE, {movieId: id});
		case 'user':
			return getRouteHref(ROUTE_USER, {userId: id});
		case 'person':
			return getRouteHref(ROUTE_PERSON, {personId: id});
		case 'show':
			return getRouteHref(ROUTE_SHOW, {showId: id});
		case 'season':
			return getRouteHref(ROUTE_SHOW_SEASON, {
				showId: id,
				showSeasonId: season_number,
			});
		case 'episode':
			return getRouteHref(ROUTE_SHOW_EPISODE, {
				showId: id,
				showSeasonId: season_number,
				showEpisodeId: episode_number,
			});
	}
}

function series(count: number) {
	const form = new Intl.PluralRules('ru')
		.select(count);
	return [count, form === 'one' ? 'серию' : form === 'few' ? 'серии' : 'серий'].join(' ');
}

export function episodeNumbers(numbers: number[]) {
	const sorted = [...new Set(numbers)].sort((a, b) => a - b);
	const ranges: string[] = [];
	for (let i = 0; i < sorted.length; i++) {
		const start = sorted[i];
		while (sorted[i + 1] === sorted[i] + 1) {
			i++;
		}
		ranges.push(start === sorted[i] ? String(start) : [start, sorted[i]].join('–'));
	}
	return ranges.join(', ');
}

export function describeActivity(event: IActivityEvent, changes: IActivityItem['changes'], count = 1) {
	const female = event.user.gender === 'female';
	const verb = (male: string, feminine = male + 'а') => (female ? feminine : male);
	const watched = verb('Посмотрел');
	const reset = verb('Снял', 'Сняла') + ' отметку о просмотре';
	if (changes.is_following) {
		return changes.is_following.to ? verb('Подписался', 'Подписалась') : verb('Отписался', 'Отписалась');
	}
	if (changes.is_tracking) {
		return verb(changes.is_tracking.to ? 'Начал' : 'Перестал') + ' отслеживать';
	}
	if (changes.episodes) {
		const n = changes.episodes.to;
		return n > 0 ? watched + ' ' + series(n) : reset + ' · ' + Math.abs(n);
	}
	switch (changes.status?.to) {
		case 'going':
			return verb('Добавил') + ' в планы';
		case 'completed':
			return verb('Прошёл', 'Прошла') + ' игру';
		case 'watching':
			return 'Смотрит сериал';
		case 'playing':
			return 'Играет';
		case 'watched':
			return watched + (event.target_type === 'movie' ? ' фильм' : ' сериал');
		case 'stopped':
			return event.target_type === 'game' ? verb('Забросил') + ' игру' : verb('Перестал') + ' смотреть';
		case 'not watched':
			return reset;
		case 'not played':
			return verb('Сбросил') + ' статус игры';
	}
	if (event.target_type === 'episode' && changes.score) {
		if (changes.score.to === -1) {
			return count > 1 ? reset + ' · ' + count : reset;
		}
		if (changes.score.to === 0 || changes.score.from === -1) {
			return watched + ' ' + series(count);
		}
	}
	if (changes.score) {
		if (!changes.score.to) {
			return verb('Убрал') + ' оценку';
		}
		return changes.score.from > 0 ? verb('Изменил') + ' оценку' : verb('Оценил');
	}
	if (changes.review) {
		return changes.review.to ? verb('Оставил') + ' отзыв' : verb('Удалил') + ' отзыв';
	}
	if (changes.spent_time) {
		return verb('Обновил') + ' время игры';
	}
	return changes.actor_likes || changes.director_likes ? '' : verb('Обновил') + ' статус';
}
