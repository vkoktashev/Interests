import React, {useCallback, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import Modal from '@steroidsjs/core/ui/modal/Modal';
import {useBem, useComponents, useDispatch} from '@steroidsjs/core/hooks';
import {IModalProps} from '@steroidsjs/core/ui/modal/Modal/Modal';
import './register-form.scss';
import {login} from '@steroidsjs/core/actions/auth';
import {
	Button,
	Form,
	InputField,
	PasswordField,
	RadioListField
} from 'ui/form';
import GoogleSignInButton from '../../shared/auth/GoogleSignInButton';

interface IRegistrationValues {
	username: string,
	email: string,
	password: string,
	passwordConfirm: string,
	gender: string,
}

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

export function RegisterForm(props: IModalProps) {
    const bem = useBem('register-form');
	const {http} = useComponents();
	const dispatch = useDispatch();
	const [isLoading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const [isRegistrationSuccess, setRegistrationSuccess] = useState(false);
	const [googleSignupPending, setGoogleSignupPending] = useState<{signupToken: string, email: string} | null>(null);
	const form = useForm<IRegistrationValues>({
		defaultValues: {username: '', email: '', password: '', passwordConfirm: '', gender: 'male'},
	});
	const {setValue} = form;
	const {username, email, password, passwordConfirm} = useWatch({control: form.control});
	const passwordsMismatch = !!passwordConfirm?.length && password !== passwordConfirm;
	const passwordTooShort = !!password?.length && password.length < 6;
	const isGoogleMode = !!googleSignupPending;
	const isInvalid = isGoogleMode
		? (!username?.length || isRegistrationSuccess)
		: (password !== passwordConfirm
			|| !username?.length
			|| !email?.length
			|| !password?.length
			|| passwordTooShort
			|| isRegistrationSuccess);

	const onRegistration = useCallback(async (values: IRegistrationValues) => {
		if (isInvalid || isLoading) {
			return;
		}
		setLoading(true);
		setError('');
		try {
			if (googleSignupPending) {
				const response = await http.post('/users/auth/google_signup_complete/', {
					signup_token: googleSignupPending.signupToken,
					username: values.username,
					gender: values.gender,
				});
				dispatch(login(response.access, false, {
					refreshToken: response.refresh,
				}));
				props.onClose();
				return;
			}

			await http.post('/users/auth/signup/', values);
			setRegistrationSuccess(true);
		} catch (error) {
			const data = error?.response?.data;
			const errorMessage = data?.error
				|| (data && Object.values(data).flat().flat().join('\n'))
				|| __('Ошибка сервера');
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
    }, [dispatch, googleSignupPending, http, isInvalid, isLoading, props]);

	const onGoogleCredential = useCallback(async (credential: string) => {
		setLoading(true);
		setError('');
		try {
			const response = await http.post('/users/auth/google_signup_prepare/', {credential});
			setGoogleSignupPending({
				signupToken: response.signup_token,
				email: response.email,
			});
			setValue('username', response.suggested_username || '');
		} catch (error) {
			const data = error?.response?.data;
			const errorMessage = data?.error || __('Не удалось продолжить регистрацию через Google');
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
	}, [http, setValue]);

	return (
		<Modal
            {...props}
            size='sm'
            className={bem.block()}
            onClose={props.onClose}
			title={__('Регистрация')}
		>
			<Form
				methods={form}
				onSubmit={onRegistration}
				className={bem.element('form')}
			>
				<div className={bem.element('intro')}>
					<div className={bem.element('intro-title')}>
						{isGoogleMode ? __('Выберите никнейм') : __('Создайте аккаунт')}
					</div>
					<div className={bem.element('intro-text')}>
						{isGoogleMode
							? __('Google аккаунт подтверждён. Укажите ник, под которым вас будут видеть другие пользователи.')
							: __('Сохраняйте игры, фильмы и сериалы, ставьте оценки и собирайте статистику в одном профиле.')}
					</div>
				</div>

				{!!error && (
					<p className={bem.element('fail')}>
						{error}
					</p>
				)}

				{isRegistrationSuccess && (
					<div className={bem.element('success-card')}>
						<div className={bem.element('success-title')}>
							{__('Аккаунт создан')}
						</div>
						<div className={bem.element('success-text')}>
							<strong>{username}</strong>, {__('добро пожаловать! Осталось подтвердить электронную почту по письму, которое мы отправили.')}
						</div>
						<div className={bem.element('actions')}>
							<Button
								type='button'
								className={bem.element('secondary-button')}
								label={__('Закрыть')}
								onClick={props.onClose}
							/>
						</div>
					</div>
				)}

				{!isRegistrationSuccess && (
					<div className={bem.element('fields')}>
						<InputField
							name='username'
							label={__('Никнейм')}
							placeholder={__('Например, cinefox')}
							className={bem.element('input')}
							inputProps={{autoComplete: 'username'}}
						/>
						<RadioListField
							name='gender'
							items={genderItems}
							label={__('Пол')}
							fieldLayoutClassName={bem.element('input')}
						/>
						{isGoogleMode ? (
							<div className={bem.element('google-selected')}>
								<div className={bem.element('google-selected-label')}>{__('Google аккаунт')}</div>
								<div className={bem.element('google-selected-email')}>{googleSignupPending?.email}</div>
							</div>
						) : (
							<>
								<InputField
									type='email'
									name='email'
									label={__('Электронная почта')}
									placeholder='name@example.com'
									className={bem.element('input')}
									inputProps={{autoComplete: 'email'}}
								/>
								<PasswordField
									name='password'
									label={__('Пароль')}
									className={bem.element('input')}
									showSecurityBar
									inputProps={{autoComplete: 'new-password'}}
								/>
								<div className={bem.element('hint', {warn: passwordTooShort})}>
									{__('Минимум 6 символов. Лучше использовать буквы разного регистра и цифры.')}
								</div>

								<PasswordField
									name='passwordConfirm'
									label={__('Подтверждение пароля')}
									className={bem.element('input')}
									inputProps={{autoComplete: 'new-password'}}
									errors={[passwordsMismatch && __('Пароли не совпадают')].filter(Boolean)}
								/>
								<div className={bem.element('hint', {error: passwordsMismatch, ok: !!passwordConfirm && !passwordsMismatch})}>
									{passwordsMismatch
										? __('Пароли не совпадают')
										: (passwordConfirm ? __('Пароли совпадают') : __('Повторите пароль для проверки'))}
								</div>
							</>
						)}
					</div>
				)}

				{!isRegistrationSuccess && (
					<div className={bem.element('footer')}>
						<div className={bem.element('actions')}>
							<Button
								type='submit'
								className={bem.element('auth-button')}
								disabled={isInvalid || isLoading}
								label={isLoading
									? (isGoogleMode ? __('Создаём аккаунт...') : __('Создаём аккаунт...'))
									: (isGoogleMode ? __('Завершить регистрацию через Google') : __('Зарегистрироваться'))}
							/>
						</div>

						{!isGoogleMode && (
							<GoogleSignInButton
								className={bem.element('google')}
								disabled={isLoading}
								onCredential={onGoogleCredential}
								onError={setError}
							/>
						)}
					</div>
				)}
			</Form>
		</Modal>
	);
}
