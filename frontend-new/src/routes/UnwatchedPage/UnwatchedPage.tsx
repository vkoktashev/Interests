import {skipToken} from '@reduxjs/toolkit/query';
import {removeWatchedEpisodes, useUnwatchedQuery} from 'api/discoveryApi';
import {useUpdateMediaTrackingMutation} from 'api/mediaApi';
import RequestState from 'ui/RequestState/RequestState';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useForm, useWatch, type Control} from 'react-hook-form';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {Button} from 'ui/form';
import {showNotification} from 'reducers/notifications';
import {openModal} from 'reducers/dialogs';

import RollingValue from './RollingValue';
import ShowBlock from './views/ShowBlock';
import useAnimatedShows from './useAnimatedShows';
import UnwatchedSkeleton from './UnwatchedSkeleton';
import {ISetEpisodesPayload, IUnwatchedShow} from './views/types';
import pluralizeRu from '../../shared/pluralizeRu';
import LoginForm from '../../modals/LoginForm';
import {isCancelledApiError} from 'application/api';
import {saveFailedNotification, savedNotification} from '../../shared/saveNotifications';
import './unwatched-page.scss';

type TEpisodeSelections = Record<string, boolean>;

const EMPTY_SHOWS: IUnwatchedShow[] = [];

function SaveBar({control, buttonIsLoading, onClear}: {
	control: Control<TEpisodeSelections>;
	buttonIsLoading: boolean;
	onClear: () => void;
}) {
	const bem = useBem('UnwatchedPage');
	const values = useWatch({control});
	const checkedCount = Object.values(values).filter(Boolean).length;
	const hasCheckedEpisodes = checkedCount > 0;
	useUnsavedChanges(hasCheckedEpisodes);

	return (
		<div className={bem.element('save-episodes-block', {hidden: !hasCheckedEpisodes})}>
			<div className={bem.element('save-info')}>
				Выбрано {checkedCount} {pluralizeRu(checkedCount, 'серия', 'серии', 'серий')}
			</div>
			<button
				type='button'
				className={bem.element('clear')}
				disabled={buttonIsLoading}
				onClick={onClear}
			>
				Сбросить
			</button>
			<Button
				className={bem.element('save-episodes-button')}
				type='submit'
				isLoading={buttonIsLoading}
			>
				Сохранить
			</Button>
		</div>
	);
}

function UnwatchedPage() {
	const bem = useBem('UnwatchedPage');
	const dispatch = useDispatch();
	const [updateMediaTracking] = useUpdateMediaTrackingMutation();
	const [buttonIsLoading, setButtonLoading] = useState(false);
	const [draft, setDraft] = useState<{userId: number, values: TEpisodeSelections} | null>(null);
	const user = useSelector(getUser);
	const isAuthorized = Boolean(user?.id);
	const form = useForm<TEpisodeSelections>({defaultValues: {}});
	const {reset, setValue} = form;
	const selectionAnchor = useRef<HTMLInputElement | null>(null);

	const handleSelection = (event: React.FormEvent<HTMLDivElement>) => {
		const input = event.target;
		if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox') return;

		const anchor = selectionAnchor.current;
		selectionAnchor.current = input.hasAttribute('data-episode') ? input : null;
		if (!anchor || !selectionAnchor.current || !(event.nativeEvent instanceof MouseEvent && event.nativeEvent.shiftKey)) return;

		// Follow the displayed order across shows, skipping collapsed seasons.
		const rows = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>(
			'input[data-episode]:enabled:not([inert] *)'
		));
		const start = rows.indexOf(anchor);
		const end = rows.indexOf(input);
		if (start < 0 || end < 0) return;

		for (const row of rows.slice(Math.min(start, end), Math.max(start, end) + 1)) {
			if (row.checked !== input.checked) setValue(row.name, input.checked);
		}
	};

	useEffect(() => {
		selectionAnchor.current = null;
		reset(draft && draft.userId === user?.id ? draft.values : {});
	}, [draft, reset, user?.id]);

	const {currentData, isFetching, isError, refetch} = useUnwatchedQuery(
		isAuthorized ? undefined : skipToken,
		{refetchOnMountOrArgChange: true},
	);

	const shows = currentData ?? EMPTY_SHOWS;
	const {listRef, visibleShows} = useAnimatedShows(shows, user?.id);
	const remaining = useMemo(() => new Map(shows.map(show => [show.tmdb_id, show])), [shows]);
	const pending = isFetching && !currentData;

	const stats = useMemo(() => {
		return shows.reduce((acc, show) => {
			acc.shows += 1;
			acc.seasons += show.seasons?.length || 0;
			acc.episodes += show.seasons?.reduce((sum, season) => sum + (season.episodes?.length || 0), 0) || 0;
			return acc;
		}, {shows: 0, seasons: 0, episodes: 0});
	}, [shows]);

	const setEpisodesStatus = useCallback(async (showId: string, payload: ISetEpisodesPayload) => {
		await updateMediaTracking({
			target: {type: 'show', id: showId},
			action: 'episodes',
			update: {...payload},
			updatesUnwatchedCache: true,
		}).unwrap();

		const ids = new Set(payload.episodes.filter(episode => episode.score > -1).map(episode => episode.tmdb_id));
		dispatch(removeWatchedEpisodes(Number(showId), ids));
		ids.forEach(id => setValue([showId, id].join('_'), false));
	}, [dispatch, updateMediaTracking, setValue]);

	const setEpisodeScore = useCallback(async (showId: string, payload: ISetEpisodesPayload) => {
		try {
			await setEpisodesStatus(showId, payload);
			dispatch(savedNotification());
		} catch (error) {
			if (!isCancelledApiError(error))
				dispatch(saveFailedNotification());
			throw error;
		}
	}, [dispatch, setEpisodesStatus]);

	const onSubmit = useCallback(async (values: TEpisodeSelections) => {
		if (buttonIsLoading) return;
		setButtonLoading(true);
		const showsMap = new Map<string, Array<{tmdb_id: number; score: number}>>();

		Object.entries(values).forEach(([key, value]) => {
			if (!value) {
				return;
			}

			const [showId, episodeId] = key.split('_');
			if (!showId || !episodeId) {
				return;
			}

			const list = showsMap.get(showId) || [];
			list.push({
				tmdb_id: Number(episodeId),
				score: 0,
			});
			showsMap.set(showId, list);
		});

		const results = await Promise.all(
			Array.from(showsMap.entries()).map(async ([showId, episodes]) => {
				try {
					await setEpisodesStatus(showId, {episodes});
					return {showId, episodes, status: 'saved'};
				} catch (error) {
					return {
						showId,
						episodes,
						status: isCancelledApiError(error) ? 'sessionExpired' : 'failed',
					};
				}
			})
		);
		if (results.some(result => result.status === 'sessionExpired')) {
			const failedValues = results.reduce((result, showResult) => {
				if (showResult.status !== 'saved')
					showResult.episodes.forEach(episode => {
						result[[showResult.showId, episode.tmdb_id].join('_')] = true;
					});

				return result;
			}, {} as TEpisodeSelections);
			setDraft({userId: user.id, values: failedValues});
		} else if (results.some(result => result.status === 'failed')) {
			dispatch(showNotification('Не удалось сохранить все отметки. Повторите сохранение.', 'error'));
		} else {
			setDraft(null);
			dispatch(savedNotification());
		}
		setButtonLoading(false);
	}, [buttonIsLoading, dispatch, setEpisodesStatus, user?.id]);

	if (!isAuthorized) {
		return (
			<div className={bem.block()}>
				<div className={bem.element('body')}>
					<section className={bem.element('hero')}>
						<div>
							<h1 className={bem.element('title')}>Непросмотренные серии</h1>
							<p className={bem.element('subtitle')}>
								Войдите в аккаунт, чтобы видеть персональный список непросмотренных серий.
							</p>
						</div>
					</section>

					<div className={bem.element('empty')}>
						<Button onClick={() => dispatch(openModal(LoginForm))}>
							Войти
						</Button>
					</div>
				</div>
			</div>
		);
	}

	if (isError && !visibleShows.length) return <RequestState status='error' message='Не удалось загрузить серии' onRetry={refetch} />;

	return (
		<div className={bem.block()}>
			<form
				className={bem.element('body')}
				onSubmit={form.handleSubmit(onSubmit)}
			>
				<header className={bem.element('hero')}>
					<h1 className={bem.element('title')}>Непросмотренные серии</h1>
					{pending && <span className={bem.element('placeholder', {stats: true})} aria-hidden='true' />}
					{visibleShows.length > 0 && (
						<p className={bem.element('stats')}>
							<RollingValue value={stats.shows} /> {pluralizeRu(stats.shows, 'сериал', 'сериала', 'сериалов')}
							{' · '}<RollingValue value={stats.seasons} /> {pluralizeRu(stats.seasons, 'сезон', 'сезона', 'сезонов')}
							{' · '}<RollingValue value={stats.episodes} /> {pluralizeRu(stats.episodes, 'серия', 'серии', 'серий')}
						</p>
					)}
				</header>

				{pending ? (
					<UnwatchedSkeleton />
				) : visibleShows.length > 0 ? (
					<div ref={listRef} className={bem.element('shows')} inert={buttonIsLoading} onChange={handleSelection}>
						{visibleShows.map(show => (
							<ShowBlock
								show={show}
								remaining={remaining.get(show.tmdb_id) ?? show}
								setShowEpisodeUserStatus={setEpisodeScore}
								key={show.tmdb_id}
								control={form.control}
								setValue={setValue}
							/>
						))}
					</div>
				) : (
					<div className={bem.element('empty')}>
						Вы посмотрели все вышедшие серии. Новые появятся здесь после выхода.
					</div>
				)}

				<SaveBar
					control={form.control}
					buttonIsLoading={buttonIsLoading}
					onClear={() => {
						selectionAnchor.current = null;
						setDraft(null);
						reset({});
					}}
				/>
			</form>
		</div>
	);
}

export default UnwatchedPage;
