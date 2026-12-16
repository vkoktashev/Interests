import {useEffect, useRef, useState} from 'react';
import {LuArrowLeft, LuMailCheck} from 'react-icons/lu';
import {useBem} from 'application/hooks';
import Modal, {type IModalProps} from 'ui/Modal/Modal';
import {Button} from 'ui/form';
import LoginForm from './LoginForm/LoginForm';
import {RegisterForm} from './RegisterForm/RegisterForm';
import {ResetPasswordForm} from './ResetPasswordForm/ResetPasswordForm';
import './auth-modal.scss';

type Screen = 'login' | 'register' | 'reset';

export interface AuthFormProps {
	onClose: () => void,
	onSwitch: (screen: Screen) => void,
	onSent: (email: string) => void,
}

const titles = {
	login: 'Вход в Interests',
	register: 'Создать аккаунт',
	reset: 'Сброс пароля',
};

function AuthModal({initial, ...props}: IModalProps & {initial: Screen}) {
	const bem = useBem('auth-modal');
	const content = useRef<HTMLDivElement>(null);
	const [screen, setScreen] = useState(initial);
	const [sentTo, setSentTo] = useState('');
	useEffect(() => {
		content.current?.focus({preventScroll: true});
	}, [screen, sentTo]);

	const CurrentForm = {login: LoginForm, register: RegisterForm, reset: ResetPasswordForm}[screen];
	const switchScreen = (next: Screen) => {
		setSentTo('');
		setScreen(next);
	};

	return (
		<Modal {...props} className={bem.block()} title={sentTo ? 'Проверьте почту' : titles[screen]}>
			<div ref={content} tabIndex={-1} className={bem.element('screen')}>
				{sentTo ? (
					<div className={bem.element('form')} role='status'>
						<LuMailCheck className={bem.element('sent')} aria-hidden />
						<p className={bem.element('description')}>
							{screen === 'reset'
								? 'Ссылка для смены пароля отправлена на '
								: 'Чтобы активировать аккаунт, перейдите по ссылке в письме на '}
							<strong>{sentTo}</strong>.
						</p>
						<Button type='button' className={bem.element('primary')} onClick={props.onClose}>Закрыть</Button>
						<button type='button' className={bem.element('link')} onClick={() => switchScreen('login')}>
							<LuArrowLeft aria-hidden />Вернуться ко входу
						</button>
					</div>
				) : (
					<CurrentForm onClose={props.onClose} onSwitch={switchScreen} onSent={setSentTo} />
				)}
			</div>
		</Modal>
	);
}

export function LoginModal(props: IModalProps) {
	return <AuthModal {...props} initial='login' />;
}

export function RegisterModal(props: IModalProps) {
	return <AuthModal {...props} initial='register' />;
}

export function ResetPasswordModal(props: IModalProps) {
	return <AuthModal {...props} initial='reset' />;
}
