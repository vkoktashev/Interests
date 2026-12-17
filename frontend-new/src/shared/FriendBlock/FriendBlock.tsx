import {useState} from 'react';
import {LuSearch} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import RequestState from 'ui/RequestState/RequestState';

import CardUser from '../CardUser';

import './friend-block.scss';

import type {IUserCard} from '../CardUser/CardUser';

export default function FriendBlock({users}: {users: IUserCard[]}) {
	const bem = useBem('friends-block');
	const [query, setQuery] = useState('');
	const showSearch = users.length >= 8;
	const search = showSearch ? query.trim().toLowerCase() : '';
	const visibleUsers = search ? users.filter(user => user.username.toLowerCase().includes(search)) : users;

	return (
		<section className={bem.block()}>
			<div className={bem.element('header')}>
				<h3 className={bem.element('title')}>
					Подписки
					<span className={bem.element('count')} aria-live='polite'>
						{search ? `${visibleUsers.length} из ${users.length}` : users.length}
					</span>
				</h3>
				{showSearch && (
					<label className={bem.element('search')}>
						<LuSearch aria-hidden='true' />
						<input
							type='search'
							aria-label='Поиск по подпискам'
							placeholder='Поиск по имени'
							value={query}
							onChange={event => setQuery(event.target.value)}
						/>
					</label>
				)}
			</div>
			{visibleUsers.length ? (
				<ul className={bem.element('list')}>
					{visibleUsers.map(user => (
						<li key={user.id}>
							<CardUser user={user} />
						</li>
					))}
				</ul>
			) : <RequestState status='empty' message='Никого не нашли' />}
		</section>
	);
}
