import {skipToken} from '@reduxjs/toolkit/query';
import {useGoogleLinkStatusQuery, useSettingsQuery, useTelegramLinkStatusQuery, useUnlinkGoogleMutation, useUpdateSettingsMutation} from 'api/settingsApi';
import type {ISettingsValues} from 'api/settingsApi';
import {getApiErrorMessage} from 'application/api';
import RequestState from 'ui/RequestState/RequestState';
import SaveDock from '../../shared/SaveDock';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import {useState, useCallback, useEffect, useRef} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {useBem, useComponents, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {showNotification} from 'reducers/notifications';
import {openModal} from 'reducers/dialogs';
import "./settings-page.scss";
import {Block, Skeleton} from 'ui/Skeleton/Skeleton';
import {Button, Form} from 'ui/form';
import GoogleSignInButton from '../../shared/auth/GoogleSignInButton';
import LoginForm from '../../modals/LoginForm';
import {savedNotification} from '../../shared/saveNotifications';
import {LuBell, LuLink2, LuSlidersHorizontal, LuUserRound} from 'react-icons/lu';
import {FaGoogle} from 'react-icons/fa';
import {Choice, Section, Toggle} from './views/SettingsControls';
import TelegramIntegration from './views/TelegramIntegration';

const backgroundItems = [
	{id: 'none', label: 'Без фона'},
	{id: 'activity', label: 'Из последней активности'},
	{id: 'manual', label: 'По выбору'},
];

const privacyItems = [
	{
		id: 'Все',
		label: 'Все',
	},
	{
		id: 'Никто',
		label: 'Никто',
	},
	{
		id: 'Друзья',
		label: 'Мои подписки',
	},
];

const genderItems = [
	{
		id: 'male',
		label: 'Мужской',
	},
	{
		id: 'female',
		label: 'Женский',
	},
];

const steamRegionItems = [
	{
		id: 'Россия',
		label: 'Россия',
	},
	{
		id: 'Казахстан',
		label: 'Казахстан',
	},
];

function SettingsPage({user}: {user: {id?: number, email?: string} | null}) {
	const bem = useBem('settings-page');
	const isAuthorized = Boolean(user?.id);
	const form = useForm<ISettingsValues>();
	const {handleSubmit, reset, formState: {isDirty, defaultValues}} = form;
	const formValues = useWatch({control: form.control});
	const {http} = useComponents();
	const dispatch = useDispatch();

	const accountQuery: typeof skipToken | undefined = isAuthorized ? undefined : skipToken;
	const {currentData: settings, isLoading, isError, refetch} = useSettingsQuery(accountQuery);
	const {currentData: googleLinkStatus, refetch: fetchGoogleLinkStatus, isError: googleError} =
		useGoogleLinkStatusQuery(accountQuery);
	const {currentData: telegramLinkStatus, refetch: fetchTelegramLinkStatus, isError: telegramError} = useTelegramLinkStatusQuery(accountQuery);
	const [updateSettings] = useUpdateSettingsMutation();
	const [unlinkGoogle] = useUnlinkGoogleMutation();
	const [isGoogleActionLoading, setGoogleActionLoading] = useState(false);
	const isTelegramAvailable = !!telegramLinkStatus?.is_available;
	const isTelegramLinked = !!telegramLinkStatus?.is_linked;
	const hasNoChannels = isTelegramAvailable
		&& !formValues?.notify_by_email
		&& !(formValues?.notify_by_telegram && isTelegramLinked);
	const email = settings?.email || user?.email;

	const hasChanges = isAuthorized && !!settings && isDirty;
	const [isSaving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState('');
	const savingRef = useRef(false);
	useUnsavedChanges(hasChanges || isSaving);
	useEffect(() => {
		reset(settings || {});
	}, [reset, settings]);
	useEffect(() => {
		if (!hasChanges) setSaveError('');
	}, [hasChanges]);

	const patchSettings = useCallback(async (values: ISettingsValues) => {
		if (!settings || savingRef.current) {
			return;
		}
		savingRef.current = true;
		setSaving(true);
		setSaveError('');
		const submittedValues = {...values};
		try {
			const savedSettings = await updateSettings(submittedValues).unwrap();
			reset(savedSettings || submittedValues);
			dispatch(savedNotification());
		} catch {
			setSaveError('Не удалось сохранить настройки. Попробуйте ещё раз.');
		} finally {
			savingRef.current = false;
			setSaving(false);
		}
	}, [dispatch, reset, settings, updateSettings]);

	const onGoogleLink = useCallback(async (credential: string) => {
		setGoogleActionLoading(true);
		try {
			await http.post('/users/auth/google_link/', {credential});
			await fetchGoogleLinkStatus();
			dispatch(showNotification('Google аккаунт привязан!'));
		} catch (e) {
			const errorMessage = e?.response?.data?.error || 'Не удалось привязать Google аккаунт';
			dispatch(showNotification(errorMessage, 'error'));
		} finally {
			setGoogleActionLoading(false);
		}
	}, [dispatch, fetchGoogleLinkStatus, http]);

	const onGoogleUnlink = useCallback(async () => {
		setGoogleActionLoading(true);
		try {
			await unlinkGoogle().unwrap();
			await fetchGoogleLinkStatus();
			dispatch(showNotification('Google аккаунт отвязан.'));
		} catch (e) {
			const errorMessage = getApiErrorMessage(e, 'error') || 'Не удалось отвязать Google аккаунт';
			dispatch(showNotification(errorMessage, 'error'));
		} finally {
			setGoogleActionLoading(false);
		}
	}, [dispatch, fetchGoogleLinkStatus, unlinkGoogle]);

	const onGoogleError = useCallback((message: string) => {
		dispatch(showNotification(message, 'error'));
	}, [dispatch]);

	if (!isAuthorized) {
		return (
			<div className={bem.block({guest: true})}>
				<h1>Настройки</h1>
				<p>Войдите, чтобы настроить профиль, уведомления и связанные аккаунты.</p>
				<Button onClick={() => dispatch(openModal(LoginForm))}>Войти</Button>
			</div>
		);
	}

	if (isError && !settings) return <RequestState status='error' message='Не удалось загрузить настройки' onRetry={refetch} />;
	if (isLoading || !settings) {
		return (
			<Skeleton className={bem.block()} label='Загрузка настроек'>
				<div className={bem.element('header')}><Block width={180} height={34} /></div>
				{[2, 3, 6, 2].map((rows, index) => (
					<div key={index} className={bem.element('section')}>
						<Block width={150} height={22} />
						<div>
							{Array.from({length: rows}, (_, i) => (
								<div key={i} className={bem.element('row')}>
									<Block width='48%' height={16} />
									<Block width={index ? 40 : 120} height={24} />
								</div>
							))}
						</div>
					</div>
				))}
			</Skeleton>
		);
	}

	return (
		<div className={bem.block()}>
			<header className={bem.element('header')}>
				<h1>Настройки</h1>
				{email && <span>{email}</span>}
			</header>
			<Form methods={form} onSubmit={patchSettings}>
				<fieldset className={bem.element('fields')} disabled={isSaving}>
					<Section icon={LuUserRound} title='Профиль'>
						<Choice
							name='background_mode'
							label='Персональный фон'
							items={backgroundItems}
							disabled={isSaving}
							hint={formValues.background_mode === 'manual'
								? 'Нажмите значок обоев на странице фильма, сериала или игры. Для выбора конкретного скриншота откройте его в галерее игры.'
								: formValues.background_mode === 'activity'
									? 'В профиле и на страницах без своего фона появится кадр из последней игры, фильма или сериала в вашей ленте.'
									: 'Выбранный фон виден вам на сайте, а другим пользователям — только в вашем профиле.'}
						/>
						<Choice name='gender' label='Пол' items={genderItems} disabled={isSaving} />
						<Choice name='privacy' label='Кто видит профиль' items={privacyItems} disabled={isSaving} />
						{defaultValues?.privacy !== formValues.privacy && formValues.privacy === 'Никто' && (
							<p className={bem.element('warning')} role='alert'>
								После сохранения вы исчезнете из подписок других пользователей.
							</p>
						)}
					</Section>
					<Section icon={LuSlidersHorizontal} title='Отображение'>
						<Toggle
							name='compact_feed'
							label='Компактная лента'
							hint='Показывать каждое действие отдельной строкой без обложек, группировки и реакций.'
						/>
						<Toggle name='use_image_proxy' label='Загружать изображения TMDB через прокси' hint='Включите, если постеры и кадры не загружаются.' />
						<Choice
							name='steam_account_region'
							label='Регион Steam'
							hint='Показывать цены на игры для выбранного региона.'
							items={steamRegionItems}
							disabled={isSaving}
						/>
					</Section>
					<Section icon={LuBell} title='Уведомления'>
						{isTelegramAvailable && (
							<>
								<h3>Куда отправлять</h3>
								<Toggle name='notify_by_email' label='Электронная почта' />
								<Toggle name='notify_by_telegram' label='Telegram' disabled={!isTelegramLinked} />
								{!isTelegramLinked && (
									<button
										type='button'
										className={bem.element('jump')}
										onClick={() => document.getElementById('settings-accounts')?.focus()}
									>
										Подключить Telegram в связанных аккаунтах
									</button>
								)}
								{hasNoChannels && (
									<p className={bem.element('warning')} role='status'>
										Выберите хотя бы один канал, чтобы получать уведомления.
									</p>
								)}
							</>
						)}
						<h3>О чём сообщать</h3>
						<Toggle name='receive_games_releases' label='Выход игр' />
						<Toggle name='receive_movies_releases' label='Премьеры фильмов' />
						<Toggle name='receive_movies_digital_releases' label='Цифровые релизы фильмов' />
						<Toggle name='receive_episodes_releases' label='Новые серии' />
						<Toggle name='receive_show_status_changes' label='Изменения статуса сериалов' />
						<Toggle name='receive_people_releases' label='Новые работы людей, за которыми вы следите' />
					</Section>
				</fieldset>
			</Form>
			<fieldset id='settings-accounts' className={bem.element('accounts')} tabIndex={-1} disabled={isSaving}>
				<Section icon={LuLink2} title='Связанные аккаунты'>
					{googleError && !googleLinkStatus ? (
						<Button onClick={() => fetchGoogleLinkStatus()}>Повторить загрузку Google</Button>
					) : !googleLinkStatus ? <Block height={56} /> : (
						<div className={bem.element('integration')}>
							<FaGoogle aria-hidden />
							<div>
								<strong>Google</strong>
								<p>{googleLinkStatus.is_linked ? googleLinkStatus.google_email || 'Подключён' : 'Вход в Interests без пароля'}</p>
							</div>
							{googleLinkStatus.is_linked ? (
								<Button type='button' outline color='danger' disabled={isGoogleActionLoading} onClick={onGoogleUnlink}>
									{isGoogleActionLoading ? 'Отключаем…' : 'Отвязать Google'}
								</Button>
							) : (
								<GoogleSignInButton disabled={isSaving || isGoogleActionLoading} onCredential={onGoogleLink} onError={onGoogleError} />
							)}
						</div>
					)}
					{telegramError && !telegramLinkStatus ? (
						<Button onClick={() => fetchTelegramLinkStatus()}>Повторить загрузку Telegram</Button>
					) : (
						<TelegramIntegration status={telegramLinkStatus} onStatusRefresh={fetchTelegramLinkStatus} />
					)}
				</Section>
			</fieldset>
			<SaveDock
				className={bem.element('save')}
				visible={hasChanges || isSaving}
				isSaving={isSaving}
				error={saveError}
				onSave={() => void handleSubmit(patchSettings)()}
			/>
		</div>
	);
}

export default function SettingsPageRoute() {
	const user = useSelector(getUser);

	return <SettingsPage key={user?.id ?? 'guest'} user={user} />;
}
