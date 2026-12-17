import {useState} from 'react';
import {LuChevronRight} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_USER} from 'routing/paths';

import {getDefaultAvatarUrl} from '../avatar';

import './card-user.scss';

export interface IUserCard {
	id: number | string,
	username: string,
	gender?: 'male' | 'female' | null,
	avatar?: string,
	image?: string,
}

export default function CardUser({user}: {user: IUserCard}) {
	const bem = useBem('card-user');
	const [failedUrl, setFailedUrl] = useState<string>();
	const username = user.username || 'Пользователь';
	const avatar = user.avatar || user.image || getDefaultAvatarUrl(username, user.gender);

	return (
		<Link className={bem.block()} to={getRouteHref(ROUTE_USER, {userId: user.id})}>
			<span className={bem.element('avatar')} aria-hidden='true'>
				{failedUrl === avatar ? username.charAt(0).toUpperCase() : (
					<img src={avatar} alt='' loading='lazy' onError={() => setFailedUrl(avatar)} />
				)}
			</span>
			<span className={bem.element('name')}>{username}</span>
			<LuChevronRight className={bem.element('arrow')} aria-hidden='true' />
		</Link>
	);
}
