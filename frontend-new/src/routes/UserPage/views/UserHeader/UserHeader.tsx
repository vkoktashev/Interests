import {useBem} from 'application/hooks';
import {ROUTE_SETTINGS} from 'routing/paths';
import {Button} from 'ui/form';

import {getDefaultAvatarUrl} from '../../../../shared/avatar';
import type {IUserProfile} from '../../profileApi';

import './user-header.scss';

interface IUserHeaderProps {
	user: IUserProfile,
	isCurrentUser: boolean,
	isFollowPending: boolean,
	onToggleFollow: () => void,
}

const formatCount = new Intl.NumberFormat('ru-RU');
const countPluralRules = new Intl.PluralRules('ru-RU');

function formatStatLabel(count: number, forms: Record<'one' | 'few' | 'many', string>) {
	const form = countPluralRules.select(count);
	return form === 'one' || form === 'few' ? forms[form] : forms.many;
}

function formatLastActivity(value?: string | null) {
	if (!value) {
		return null;
	}
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return null;
	}

	const today = new Date();
	const yesterday = new Date(today);
	yesterday.setDate(yesterday.getDate() - 1);
	const time = date.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});

	if (date.toDateString() === today.toDateString()) {
		return `сегодня в\u00a0${time}`;
	}
	if (date.toDateString() === yesterday.toDateString()) {
		return `вчера в\u00a0${time}`;
	}
	const day = date.toLocaleDateString('ru-RU', {
		day: 'numeric',
		month: 'long',
		year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
	});
	return `${day} в\u00a0${time}`;
}

export default function UserHeader({user, isCurrentUser, isFollowPending, onToggleFollow}: IUserHeaderProps) {
	const bem = useBem('user-header');
	const avatarUrl = user.avatar || user.image || getDefaultAvatarUrl(user.username, user.gender);
	const lastActivity = formatLastActivity(user.last_activity);
	const stats = [
		{
			label: 'Действия',
			count: user.activity_count_30d,
			forms: {one: 'действие', few: 'действия', many: 'действий'},
			suffix: ' за 30\u00a0дней',
		},
		{label: 'Игры', count: user.games_count, forms: {one: 'игра', few: 'игры', many: 'игр'}},
		{label: 'Фильмы', count: user.movies_count, forms: {one: 'фильм', few: 'фильма', many: 'фильмов'}},
		{label: 'Сериалы', count: user.shows_count, forms: {one: 'сериал', few: 'сериала', many: 'сериалов'}},
		{label: 'Подборки', count: user.collections_count, forms: {one: 'подборка', few: 'подборки', many: 'подборок'}},
		{label: 'Подписки', count: user.followed_users?.length, forms: {one: 'подписка', few: 'подписки', many: 'подписок'}},
	];

	return (
		<header className={bem.block()}>
			<div className={bem.element('top')}>
				<div className={bem.element('identity')}>
					<img className={bem.element('avatar')} src={avatarUrl} alt='' />
					<div className={bem.element('person')}>
						<h1 className={bem.element('username')}>{user.username}</h1>
						{user.is_available ? (
							(user.joined_year || lastActivity) && (
								<div className={bem.element('meta')}>
									{user.joined_year && <span>В Interests с {user.joined_year} года</span>}
									{lastActivity && (
										<span>Активность <time dateTime={user.last_activity}>{lastActivity}</time></span>
									)}
								</div>
							)
						) : (
							<span className={bem.element('privacy')}>Приватный профиль</span>
						)}
					</div>
				</div>

				{user.is_available && (isCurrentUser ? (
					<Button className={bem.element('action')} toRoute={ROUTE_SETTINGS} color='secondary'>
						Настройки профиля
					</Button>
				) : (
					<Button
						type='button'
						className={bem.element('action')}
						color={user.is_followed ? 'secondary' : 'primary'}
						disabled={isFollowPending}
						onClick={onToggleFollow}
					>
						{user.is_followed ? 'Отписаться' : 'Подписаться'}
					</Button>
				))}
			</div>

			{user.is_available && (
				<dl className={bem.element('stats')} aria-label='Статистика профиля'>
					{stats.map(({label, count, forms, suffix}) => (
						<div key={label} className={bem.element('stat')}>
							<dt className={bem.element('stat-label')}>
								{count === undefined ? label : formatStatLabel(count, forms)}{suffix}
							</dt>
							<dd className={bem.element('stat-value')}>
								{count === undefined ? '—' : formatCount.format(count)}
							</dd>
						</div>
					))}
				</dl>
			)}
		</header>
	);
}
