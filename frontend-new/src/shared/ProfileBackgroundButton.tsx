import {useEffect} from 'react';
import {LuCheck, LuWallpaper} from 'react-icons/lu';
import {useSetProfileBackgroundMutation} from 'api/settingsApi';
import {useBem, useDispatch} from 'application/hooks';
import {showNotification} from 'reducers/notifications';

import './profile-background-button.scss';

interface IProps {
	type: 'game' | 'movie' | 'show' | 'screenshot';
	objectId: number;
}

export default function ProfileBackgroundButton({type, objectId}: IProps) {
	const bem = useBem('profile-background-button');
	const dispatch = useDispatch();
	const [setBackground, {isLoading, isSuccess, reset}] = useSetProfileBackgroundMutation();
	const label = type === 'screenshot' ? 'Сделать скриншот фоном' : 'Сделать фоном';

	useEffect(() => {
		if (isSuccess) {
			const timeout = window.setTimeout(reset, 2000);
			return () => window.clearTimeout(timeout);
		}
	}, [isSuccess, reset]);

	const select = async () => {
		try {
			await setBackground({type, object_id: objectId}).unwrap();
			dispatch(showNotification('Персональный фон обновлён'));
		} catch {
			dispatch(showNotification('Не удалось изменить фон. Попробуйте ещё раз.', 'error'));
		}
	};

	return (
		<button
			type='button'
			className={bem.block()}
			onClick={select}
			disabled={isLoading}
			title={label}
			aria-label={label}
		>
			{isSuccess ? <LuCheck aria-hidden /> : <LuWallpaper aria-hidden />}
		</button>
	);
}
