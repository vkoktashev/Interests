import SegmentedControl from 'shared/SegmentedControl/SegmentedControl';
import {skipToken} from '@reduxjs/toolkit/query';
import {useEffect, useMemo, useState} from 'react';
import {LuCalendarDays, LuCheck, LuChevronDown, LuMapPin, LuPlus, LuUserRound} from 'react-icons/lu';
import {useParams} from 'react-router';

import {type TCreditRole, useMediaDetailQuery, useMediaUserInfoQuery, useUpdateMediaTrackingMutation} from 'api/mediaApi';
import {useBem, useSelector} from 'application/hooks';
import RatingStar from 'shared/Rating/RatingStar';
import MediaHeading from 'shared/MediaHeading';
import {getUser} from 'reducers/auth';
import pluralizeRu from 'shared/pluralizeRu';
import MediaTile from 'shared/MediaTile/MediaTile';
import CreditLikeButton from 'shared/PersonCard/CreditLikeButton';
import RequestState from 'ui/RequestState/RequestState';
import {Block, Lines, Skeleton} from 'ui/Skeleton/Skeleton';

import './person-page.scss';

type TWork = {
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
	actor: 'Актёр',
	director: 'Режиссёр',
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

function formatAge(birthday?: string | null, deathday?: string | null) {
	if (!birthday) {
		return '';
	}

	const [day, month, year] = birthday.split('.').map(Number);
	const today = new Date();
	const [endDay, endMonth, endYear] = deathday
		? deathday.split('.').map(Number)
		: [today.getDate(), today.getMonth() + 1, today.getFullYear()];
	const beforeBirthday = endMonth < month || (endMonth === month && endDay < day);
	const age = endYear - year - Number(beforeBirthday);

	return age >= 0 ? ` (${age} ${pluralizeRu(age, 'год', 'года', 'лет')})` : '';
}

function isPrimaryWork(item: TWork): boolean {
	if ((item.roles || []).some(role => role === 'director' || role === 'creator')) {
		return true;
	}

	const character = (item.character || '').trim();
	if (!character) {
		return true;
	}

	return !SECONDARY_CHARACTER_PATTERNS.some(pattern => pattern.test(character));
}

const TYPES = [
	{key: 'all', label: 'Все'},
	{key: 'movie', label: 'Фильмы'},
	{key: 'show', label: 'Сериалы'},
] as const;

function withType(works: TWork[], type: 'movie' | 'show') {
	return works.map(work => ({
		...work,
		type,
		date: work.release_date?.split('.').reverse().join('') || '',
	}));
}

function Biography({text}: {text: string}) {
	const bem = useBem('person-page');
	const [expanded, setExpanded] = useState(false);
	const long = text.length > 360;
	return (
		<div className={bem.element('bio')}>
			<h2>Биография</h2>
			<p>{long && !expanded ? text.slice(0, 360).replace(/\s+\S*$/, '') + '…' : text}</p>
			{long && (
				<button type='button' aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
					{expanded ? 'Свернуть' : 'Читать полностью'}
					<LuChevronDown aria-hidden='true' />
				</button>
			)}
		</div>
	);
}

export function PersonPage() {
	const bem = useBem('person-page');
	const [updateMediaTracking] = useUpdateMediaTrackingMutation();
	const user = useSelector(getUser);
	const personId = useParams().personId;
	const isAuthorized = Boolean(user?.id);
	const [type, setType] = useState<typeof TYPES[number]['key']>('all');
	const [failedPortrait, setFailedPortrait] = useState<string>();
	const [isOnlyMine, setIsOnlyMine] = useState(false);
	const [isPrimaryOnly, setIsPrimaryOnly] = useState(false);
	const [isTracked, setIsTracked] = useState(false);
	const [isTrackUpdating, setIsTrackUpdating] = useState(false);

	const mediaTarget = personId ? {type: 'person', id: personId} as const : skipToken;
	const {currentData: person, isFetching: isLoading, refetch} = useMediaDetailQuery(mediaTarget);
	const likes = useMediaUserInfoQuery(isAuthorized ? mediaTarget : skipToken);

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

	const works = useMemo(() => [
		...withType(person?.movies ?? [], 'movie'),
		...withType(person?.shows ?? [], 'show'),
	].sort((a, b) => b.date.localeCompare(a.date)), [person?.movies, person?.shows]);
	const roles = [...new Set(works.flatMap(work => work.roles || []))];
	const filtered = works.filter(work => (!isOnlyMine || work.user_status) && (!isPrimaryOnly || isPrimaryWork(work)));
	const movieCount = filtered.filter(work => work.type === 'movie').length;
	const counts = {all: filtered.length, movie: movieCount, show: filtered.length - movieCount};
	const visible = type === 'all' ? filtered : filtered.filter(work => work.type === type);

	if (!person) {
		if (!isLoading) {
			return <RequestState status='error' message='Не удалось загрузить страницу человека' onRetry={refetch} />;
		}
		return (
			<Skeleton className={bem.block()} label='Загрузка страницы человека'>
				<div className={bem.element('header')}>
					<Block className={bem.element('portrait')} ratio='2 / 3' />
					<div className={bem.element('identity')}>
						<Block width='70%' height={40} />
						<Lines count={4} />
					</div>
				</div>
				<Block height={36} width='45%' />
				<div className={bem.element('grid')}>
					{Array.from({length: 5}, (_, i) => <Block key={i} ratio='2 / 3' />)}
				</div>
			</Skeleton>
		);
	}

	const aliases = (person.also_known_as || []).filter((name: string) => name !== person.name);
	const dates = [person.birthday, person.deathday].filter(Boolean).join(' — ');
	return (
		<article className={bem.block()}>
			<header className={bem.element('header')}>
				<div className={bem.element('portrait')}>
					{person.profile_path && person.profile_path !== failedPortrait ? (
						<img src={person.profile_path} alt={person.name} onError={() => setFailedPortrait(person.profile_path)} />
					) : <LuUserRound aria-hidden='true' />}
				</div>
				<div className={bem.element('identity')}>
					<div>
						{roles.length > 0 && (
							<p className={bem.element('roles')}>{roles.map(role => ROLE_LABELS[role] || role).join(' · ')}</p>
						)}
						<MediaHeading model='person' objectId={person.id}>{person.name}</MediaHeading>
					</div>
					{isAuthorized && (
						<button
							type='button'
							className={bem.element('track')}
							aria-pressed={isTracked}
							disabled={isTrackUpdating}
							onClick={toggleTracked}
						>
							{isTracked ? <LuCheck aria-hidden='true' /> : <LuPlus aria-hidden='true' />}
							{isTracked ? 'Отслеживаю' : 'Отслеживать'}
						</button>
					)}
				</div>
				<div className={bem.element('about')}>
					{(dates || person.place_of_birth) && (
						<div className={bem.element('facts')}>
							{dates && (
								<span><LuCalendarDays aria-hidden='true' />{!person.birthday && 'Дата смерти '}{dates}{formatAge(person.birthday, person.deathday)}</span>
							)}
							{person.place_of_birth && <span><LuMapPin aria-hidden='true' />{person.place_of_birth}</span>}
						</div>
					)}
					{person.biography && <Biography key={person.id} text={person.biography} />}
					{aliases.length > 0 && (
						<details key={person.id}>
							<summary>Другие имена ({aliases.length})</summary>
							<p>{aliases.join(' · ')}</p>
						</details>
					)}
				</div>
			</header>

			<section className={bem.element('filmography')}>
				<h2>Фильмография</h2>
				<div className={bem.element('toolbar')}>
					<SegmentedControl
						className={bem.element('types')}
						label='Тип работы'
						value={type}
						options={TYPES.map(({key, label}) => ({
							value: key, label: <>{label} <span>{counts[key]}</span></>,
						}))}
						onChange={setType}
					/>
					<div className={bem.element('filters')}>
						{isAuthorized && (
							<label><input type='checkbox' checked={isOnlyMine} onChange={() => setIsOnlyMine(!isOnlyMine)} />Только моё</label>
						)}
						<label>
							<input type='checkbox' checked={isPrimaryOnly} onChange={() => setIsPrimaryOnly(!isPrimaryOnly)} />
							Основные работы
						</label>
					</div>
				</div>
				{visible.length ? (
					<ul className={bem.element('grid')}>
						{visible.map(work => {
							const role = work.roles.map(key => ROLE_LABELS[key] || key).join(', ');
							const creditRoles = work.roles.filter((key): key is TCreditRole =>
								key === 'actor' || (work.type === 'movie' && key === 'director'));
							const likedRoles = likes.currentData?.[`liked_${work.type}_roles`]?.[work.id];
							const kind = work.type === 'movie' ? 'Фильм' : 'Сериал';
							return (
								<MediaTile
									key={work.type + work.id}
									to={`/${work.type}/${work.id}`}
									title={work.name || work.original_name}
									poster={work.poster_path}
									coverAction={creditRoles.length > 0 && (
										<div className={bem.element('likes')}>
											{creditRoles.map(creditRole => (
												<CreditLikeButton
													key={creditRole}
													className={bem.element('like')}
													target={{type: work.type, id: work.id}}
													personId={person.id}
													labelTarget={work.name || work.original_name}
													role={creditRole}
													showRole={creditRoles.length > 1}
													liked={Boolean(likedRoles?.includes(creditRole))}
													pending={likes.isFetching}
													onRetry={likes.isError ? likes.refetch : undefined}
												/>
											))}
										</div>
									)}
									score={work.score ? <><RatingStar />{(work.score / 10).toFixed(1)}</> : undefined}
									status={work.user_status || undefined}
									detail={work.user_score ? 'Моя оценка ' + work.user_score : undefined}
									comment={[
										[kind, work.release_date].filter(Boolean).join(' · '),
										[role, work.character].filter(Boolean).join(' — '),
									].join('\n')}
								/>
							);
						})}
					</ul>
				) : (
					<RequestState status='empty' message={works.length ? 'По выбранным фильтрам работ нет' : 'Фильмография пока пуста'} />
				)}
			</section>
		</article>
	);
}
