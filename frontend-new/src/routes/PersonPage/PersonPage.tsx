import RequestState from 'ui/RequestState/RequestState';
import {skipToken} from '@reduxjs/toolkit/query';
import {useMediaDetailQuery, useUpdateMediaTrackingMutation} from 'api/mediaApi';
import React, {useEffect, useMemo, useState} from 'react';

import './person-page.scss';
import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {useParams} from 'react-router';
import {Block, Lines, Rows, Skeleton} from 'ui/Skeleton/Skeleton';

import TmdbMediaCard from '../../shared/TmdbMediaCard/TmdbMediaCard';
import {getMediaStatusBadgeByLabel} from '../../shared/mediaStatus';

type TPersonMovie = {
	id: number;
	name: string;
	original_name: string;
	poster_path: string;
	release_date: string;
	score: number | null;
	roles: string[];
	character?: string;
	user_status?: string | null;
	user_score?: number | null;
};
type TPersonShow = {
	id: number;
	name: string;
	original_name: string;
	poster_path: string;
	release_date: string;
	score: number | null;
	roles: string[];
	character?: string;
	user_status?: string | null;
	user_score?: number | null;
};

const ROLE_LABELS: Record<string, string> = {
	actor: 'Актер',
	director: 'Режиссер',
	creator: 'Создатель',
};

const SECONDARY_CHARACTER_PATTERNS = [
	/\bself\b/i,
	/\bhimself\b/i,
	/\bherself\b/i,
	/\bthemselves\b/i,
	/\bcameo\b/i,
	/\barchive footage\b/i,
	/\buncredited\b/i,
];

function isPrimaryWork(item: TPersonMovie | TPersonShow): boolean {
	if ((item.roles || []).some(role => role === 'director' || role === 'creator')) {
		return true;
	}

	const character = (item.character || '').trim();
	if (!character) {
		return true;
	}

	return !SECONDARY_CHARACTER_PATTERNS.some(pattern => pattern.test(character));
}

function getEmptyWorksText(
	mediaLabel: 'фильмов' | 'сериалов',
	isOnlyMine: boolean,
	isPrimaryOnly: boolean,
): string {
	if (isOnlyMine && isPrimaryOnly) {
		return `У вас пока нет отмеченных основных ${mediaLabel} с этим человеком.`;
	}
	if (isOnlyMine) {
		return `У вас пока нет отмеченных ${mediaLabel} с этим человеком.`;
	}
	if (isPrimaryOnly) {
		return `Основные работы в разделе ${mediaLabel} пока не найдены.`;
	}
	return `${mediaLabel === 'фильмов'
		? 'Фильмы с этим человеком пока не найдены.'
		: 'Сериалы с этим человеком пока не найдены.'}`;
}

export function PersonPage() {
	const bem = useBem('person-page');
	const [updateMediaTracking] = useUpdateMediaTrackingMutation();
	const user = useSelector(getUser);
	const personId = useParams().personId;
	const isAuthorized = Boolean(user?.id);
	const [isOnlyMine, setIsOnlyMine] = useState(false);
	const [isPrimaryOnly, setIsPrimaryOnly] = useState(false);
	const [isTracked, setIsTracked] = useState(false);
	const [isTrackUpdating, setIsTrackUpdating] = useState(false);

	const mediaTarget = personId ? {type: 'person', id: personId} as const : skipToken;
	const {currentData: person, isFetching: isLoading, refetch} = useMediaDetailQuery(mediaTarget);

	useEffect(() => {
		if (person?.name) {
			document.title = `${person.name} - Interests`;
		}
	}, [person?.name]);

	useEffect(() => {
		if (!isAuthorized) {
			setIsOnlyMine(false);
		}
	}, [isAuthorized]);

	useEffect(() => {
		setIsTracked(Boolean(person?.is_tracked));
	}, [person?.id, person?.is_tracked]);

	const toggleTracked = async () => {
		if (!person?.id || isTrackUpdating) {
			return;
		}

		const nextIsTracked = !isTracked;
		setIsTracked(nextIsTracked);
		setIsTrackUpdating(true);

		try {
			await updateMediaTracking({target: {type: 'person', id: person.id}, action: 'track', update: {is_tracked: nextIsTracked}}).unwrap();
		} catch (error) {
			setIsTracked(!nextIsTracked);
		} finally {
			setIsTrackUpdating(false);
		}
	};

	const alsoKnownAs = Array.isArray(person?.also_known_as) ? person.also_known_as : [];
	const movies = Array.isArray(person?.movies) ? person.movies as TPersonMovie[] : [];
	const shows = Array.isArray(person?.shows) ? person.shows as TPersonShow[] : [];
	const visibleMovies = useMemo(
		() => movies.filter(movie => (
			(!isOnlyMine || Boolean(movie.user_status)) &&
			(!isPrimaryOnly || isPrimaryWork(movie))
		)),
		[isOnlyMine, isPrimaryOnly, movies]
	);
	const visibleShows = useMemo(
		() => shows.filter(show => (
			(!isOnlyMine || Boolean(show.user_status)) &&
			(!isPrimaryOnly || isPrimaryWork(show))
		)),
		[isOnlyMine, isPrimaryOnly, shows]
	);
	const infoRows = [
		{label: 'Дата рождения', value: person?.birthday},
		{label: 'Дата смерти', value: person?.deathday},
		{label: 'Место рождения', value: person?.place_of_birth},
		{label: 'Также известен как', value: alsoKnownAs.join(', ')},
	].filter(item => Boolean(item.value));

	if (!person) {
		if (isLoading) {
			return (
				<Skeleton className={bem.block()} label='Загрузка страницы человека'>
					<div className={bem.element('body')}>
						<div className={bem.element('header')}>
							<Block className={bem.element('poster')} />
							<div className={bem.element('main')}>
								<Block width='70%' height={32} />
								<Lines count={5} />
							</div>
						</div>
						<div className={bem.element('card')}>
							<Block width={150} height={22} />
							<Lines count={5} />
						</div>
						<div className={bem.element('credits-grid')}>
							<Rows count={3} />
							<Rows count={3} />
						</div>
					</div>
				</Skeleton>
			);
		}
		return <RequestState status='error' message='Не удалось загрузить страницу человека' onRetry={refetch} />;
	}

	return (
		<div className={bem.block()}>
			<div
				className={bem.element('background')}
				style={{backgroundImage: person?.profile_path ? `url(${person.profile_path})` : 'none'}}
			/>

			<div className={bem.element('body')}>
				<section className={bem.element('header')}>
					<div className={bem.element('poster')}>
						{person?.profile_path ? (
							<img src={person.profile_path} alt={person.name} className={bem.element('poster-img')} />
						) : (
							<div className={bem.element('poster-placeholder')}>{person.name}</div>
						)}
					</div>

					<div className={bem.element('main')}>
						<div className={bem.element('title-row')}>
							<h1 className={bem.element('title')}>{person.name}</h1>
							{isAuthorized && (
								<button
									type='button'
									className={bem.element('track-button', {active: isTracked})}
									aria-pressed={isTracked}
									disabled={isTrackUpdating}
									onClick={toggleTracked}
								>
									{isTracked ? 'Не отслеживать' : 'Отслеживать'}
								</button>
							)}
						</div>
						<div className={bem.element('info-list')}>
							{infoRows.map(item => (
								<div key={item.label} className={bem.element('info-row')}>
									<span className={bem.element('info-label')}>{item.label}</span>
									<span className={bem.element('info-value')}>{item.value}</span>
								</div>
							))}
						</div>
					</div>
				</section>

				<section className={bem.element('card')}>
					<h3 className={bem.element('card-title')}>Биография</h3>
					<div className={bem.element('biography')}>
						{person.biography || 'Биография пока отсутствует.'}
					</div>
				</section>

				<section className={bem.element('filters')}>
					{isAuthorized && (
						<button
							type='button'
							className={bem.element('filter-button', {active: isOnlyMine})}
							aria-pressed={isOnlyMine}
							onClick={() => setIsOnlyMine(value => !value)}
						>
							Только моё
						</button>
					)}
					<button
						type='button'
						className={bem.element('filter-button', {active: isPrimaryOnly})}
						aria-pressed={isPrimaryOnly}
						onClick={() => setIsPrimaryOnly(value => !value)}
					>
						Основные работы
					</button>
				</section>

				<div className={bem.element('credits-grid')}>
					<section className={bem.element('card')}>
						<h3 className={bem.element('card-title')}>Фильмы</h3>
						<div className={bem.element('movies')}>
							{visibleMovies.length > 0 ? (
								visibleMovies.map(movie => (
									<TmdbMediaCard
										key={movie.id}
										itemType='movie'
										className={bem.element('movie-card')}
										item={{
											id: movie.id,
											name: movie.name,
											original_name: movie.original_name,
											poster_path: movie.poster_path,
											release_date: movie.release_date,
											vote_average: movie.score !== null ? movie.score / 10 : undefined,
											user_score: movie.user_score,
										}}
										details={[
											{label: 'Роль', value: (movie.roles || []).map(role => ROLE_LABELS[role] || role).join(', ')},
											...(movie.character ? [{label: 'Персонаж', value: movie.character}] : []),
										]}
										statusBadge={getMediaStatusBadgeByLabel(movie.user_status) || undefined}
									/>
								))
							) : (
								<div className={bem.element('empty')}>
									{getEmptyWorksText('фильмов', isOnlyMine, isPrimaryOnly)}
								</div>
							)}
						</div>
					</section>

					<section className={bem.element('card')}>
						<h3 className={bem.element('card-title')}>Сериалы</h3>
						<div className={bem.element('movies')}>
							{visibleShows.length > 0 ? (
								visibleShows.map(show => (
									<TmdbMediaCard
										key={show.id}
										itemType='show'
										className={bem.element('movie-card')}
										item={{
											id: show.id,
											name: show.name,
											original_name: show.original_name,
											poster_path: show.poster_path,
											release_date: show.release_date,
											vote_average: show.score !== null ? show.score / 10 : undefined,
											user_score: show.user_score,
										}}
										details={[
											{label: 'Роль', value: (show.roles || []).map(role => ROLE_LABELS[role] || role).join(', ')},
											...(show.character ? [{label: 'Персонаж', value: show.character}] : []),
										]}
										statusBadge={getMediaStatusBadgeByLabel(show.user_status) || undefined}
									/>
								))
							) : (
								<div className={bem.element('empty')}>
									{getEmptyWorksText('сериалов', isOnlyMine, isPrimaryOnly)}
								</div>
							)}
						</div>
					</section>
				</div>
			</div>
		</div>
	);
}
