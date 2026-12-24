import {skipToken} from '@reduxjs/toolkit/query';
import {LuHeart} from 'react-icons/lu';

import {useMediaUserInfoQuery, useSetMoviePersonLikeMutation} from 'api/mediaApi';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {showNotification} from 'reducers/notifications';

import LoginForm from '../../modals/LoginForm';

import type {TMovieRole} from 'api/mediaApi';
import type {IPersonCardItem} from './PersonCard';

interface IProps {
	movieId: string;
	person: IPersonCardItem;
	role: TMovieRole;
}

export default function MoviePersonLikeButton({movieId, person, role}: IProps) {
	const bem = useBem('person-card');
	const dispatch = useDispatch();
	const user = useSelector(getUser);
	const target = user
		? {
			type: 'movie',
			id: movieId,
		} as const
		: skipToken;
	const {currentData, isFetching, isError, refetch} = useMediaUserInfoQuery(target);
	const [setLike, {isLoading}] = useSetMoviePersonLikeMutation();
	const liked = Boolean(currentData?.[`liked_${role}_ids`]?.includes(person.id));
	const work = role === 'director' ? 'режиссуру' : 'игру';
	const label = isError
		? 'Загрузить отметки повторно'
		: (liked ? 'Снять отметку за ' : 'Отметить ') + work + ' — ' + person.name;

	async function toggle() {
		if (!user) {
			dispatch(openModal(LoginForm));
			return;
		}
		if (isError) {
			refetch();
			return;
		}
		const result = await setLike({
			movieId,
			personId: person.id,
			role,
			liked: !liked,
		});
		if (result.error) {
			dispatch(showNotification('Не удалось сохранить отметку', 'error'));
		}
	}

	return (
		<button type='button'
			className={bem.element('like')}
			aria-pressed={liked}
			aria-label={label}
			title={label}
			disabled={isFetching || isLoading}
			onClick={toggle}>
			<LuHeart aria-hidden
				fill={liked ? 'currentColor' : 'none'} />
		</button>
	);
}
