import {skipToken} from '@reduxjs/toolkit/query';
import {LuHeart} from 'react-icons/lu';

import {useMediaUserInfoQuery, useSetCreditLikeMutation} from 'api/mediaApi';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {showNotification} from 'reducers/notifications';

import LoginForm from '../../modals/LoginForm';

import type {ICreditTarget, TCreditRole} from 'api/mediaApi';
import type {IPersonCardItem} from './PersonCard';

interface ILikeProps {
	target: ICreditTarget;
	personId: number;
	role: TCreditRole;
	labelTarget: string;
	liked: boolean;
	pending: boolean;
	onRetry?: () => void;
	showRole?: boolean;
	className: string;
}

export default function CreditLikeButton({
	target, personId, role, labelTarget, liked, pending, onRetry, showRole, className,
}: ILikeProps) {
	const dispatch = useDispatch();
	const user = useSelector(getUser);
	const [setLike, {isLoading}] = useSetCreditLikeMutation();
	const work = role === 'director' ? 'режиссуру' : 'игру';
	const label = onRetry
		? 'Загрузить отметки повторно'
		: (liked ? 'Снять отметку за ' : 'Отметить ') + work + ' — ' + labelTarget;

	async function toggle() {
		if (!user) {
			dispatch(openModal(LoginForm));
			return;
		}
		if (onRetry) {
			onRetry();
			return;
		}
		const result = await setLike({
			target,
			personId,
			role,
			liked: !liked,
		});
		if (result.error) {
			dispatch(showNotification('Не удалось сохранить отметку', 'error'));
		}
	}

	return (
		<button type='button'
			className={className}
			aria-pressed={liked}
			aria-label={label}
			title={label}
			disabled={pending || isLoading}
			onClick={toggle}>
			<LuHeart aria-hidden
				fill={liked ? 'currentColor' : 'none'} />
			{showRole && (role === 'director' ? 'Режиссура' : 'Игра')}
		</button>
	);
}

interface ICardProps {
	target: ICreditTarget;
	person: IPersonCardItem;
	role: TCreditRole;
}

export function PersonCardLikeButton({target, person, role}: ICardProps) {
	const bem = useBem('person-card');
	const user = useSelector(getUser);
	const {currentData, isFetching, isError, refetch} = useMediaUserInfoQuery(user ? target : skipToken);
	return (
		<CreditLikeButton
			className={bem.element('like')}
			target={target}
			personId={person.id}
			labelTarget={person.name}
			role={role}
			liked={Boolean(currentData?.[`liked_${role}_ids`]?.includes(person.id))}
			pending={isFetching}
			onRetry={isError ? refetch : undefined}
		/>
	);
}
