import type {AuthFormProps} from '../AuthModal';
import {useCallback, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {useBem, useComponents, useDispatch} from 'application/hooks';
import {login} from 'actions/auth';
import {
	Button,
	Form,
	InputField,
	PasswordField,
	RadioListField,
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

export function RegisterForm(props: AuthFormProps) {
	const bem = useBem('auth-modal');
	const {http} = useComponents();
	const dispatch = useDispatch();
	const [isLoading, setLoading] = useState(false);
	const [error, setError] = useState('');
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
		? !username?.length
		: (password !== passwordConfirm
			|| !username?.length
			|| !email?.length
			|| !password?.length
			|| passwordTooShort);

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
				dispatch(login(response.access, response.refresh));
				props.onClose();
				return;
			}

			await http.post('/users/auth/signup/', values);
			props.onSent(values.email);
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
		<Form methods={form} onSubmit={onRegistration} className={bem.element('form')}>
			{googleSignupPending && (
				<p className={bem.element('description')}>
					Аккаунт Google <strong>{googleSignupPending.email}</strong> подтверждён. Выберите никнейм для профиля.
				</p>
			)}
			<InputField
				name='username'
				label='Никнейм'
				required
				inputProps={{autoComplete: 'username', autoCapitalize: 'none', spellCheck: false}}
			/>
			{!isGoogleMode && (
				<>
					<InputField
						type='email'
						name='email'
						label='Электронная почта'
						placeholder='name@example.com'
						required
						inputProps={{autoComplete: 'email'}}
					/>
					<div>
						<PasswordField
							name='password'
							label='Пароль'
							required
							showSecurityBar
							inputProps={{autoComplete: 'new-password', minLength: 6}}
						/>
						<p className={bem.element('hint', {warn: passwordTooShort})}>Минимум 6 символов</p>
					</div>
					<PasswordField
						name='passwordConfirm'
						label='Повторите пароль'
						required
						inputProps={{autoComplete: 'new-password'}}
						errors={passwordsMismatch ? ['Пароли не совпадают'] : undefined}
					/>
				</>
			)}
			<RadioListField name='gender' items={genderItems} label='Пол' fieldLayoutClassName={bem.element('gender')} />
			{error && <p className={bem.element('error')} role='alert'>{error}</p>}
			<Button type='submit' className={bem.element('primary')} disabled={isInvalid || isLoading}>
				{isLoading ? 'Создаём аккаунт…' : (isGoogleMode ? 'Завершить регистрацию' : 'Зарегистрироваться')}
			</Button>
			{!isGoogleMode && <GoogleSignInButton disabled={isLoading} onCredential={onGoogleCredential} onError={setError} />}
			<div className={bem.element('footer')}>
				Уже есть аккаунт?
				<button type='button' className={bem.element('link')} disabled={isLoading} onClick={() => props.onSwitch('login')}>
					Войти
				</button>
			</div>
		</Form>
	);
}
