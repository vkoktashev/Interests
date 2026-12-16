import type {AuthFormProps} from '../AuthModal';
import {useCallback, useState} from 'react';
import {useForm} from 'react-hook-form';
import {useBem, useComponents, useDispatch} from 'application/hooks';
import {login} from 'actions/auth';
import {Button, Form, InputField, PasswordField} from 'ui/form';
import GoogleSignInButton from '../../shared/auth/GoogleSignInButton';

export function LoginForm({onClose, onSwitch}: AuthFormProps) {
	const bem = useBem('auth-modal');
	const dispatch = useDispatch();
	const {http} = useComponents();
	const form = useForm({defaultValues: {username: '', password: ''}});
	const [isLoading, setLoading] = useState(false);
	const [error, setError] = useState('');

	const onSubmit = useCallback(async (values: {username: string, password: string}) => {
		setError('');
		setLoading(true);

		try {
			const response = await http.post('/users/auth/login/', values);
			dispatch(login(response.access, response.refresh));
			onClose();
		} catch (e) {
			const errorMessage = e.response?.data?.detail || __('Внутренняя ошибка сервера');
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
	}, [dispatch, http, onClose]);

	const onGoogleCredential = useCallback(async (credential: string) => {
		setError('');
		setLoading(true);

		try {
			const response = await http.post('/users/auth/google_login/', {credential});
			dispatch(login(response.access, response.refresh));
			onClose();
		} catch (e) {
			const errorMessage = e.response?.data?.error || __('Не удалось войти через Google');
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
	}, [dispatch, http, onClose]);

	return (
		<Form methods={form} onSubmit={onSubmit} className={bem.element('form')}>
			<InputField
				name='username'
				label='Никнейм или почта'
				required
				inputProps={{autoComplete: 'username', autoCapitalize: 'none', spellCheck: false}}
			/>
			<div className={bem.element('password')}>
				<PasswordField name='password' label='Пароль' required inputProps={{autoComplete: 'current-password'}} />
				<button
					type='button'
					className={bem.element('link', {forgot: true})}
					disabled={isLoading}
					onClick={() => onSwitch('reset')}
				>
					Забыли пароль?
				</button>
			</div>
			{error && <p className={bem.element('error')} role='alert'>{error}</p>}
			<Button type='submit' className={bem.element('primary')} disabled={isLoading}>
				{isLoading ? 'Входим…' : 'Войти'}
			</Button>
			<GoogleSignInButton disabled={isLoading} onCredential={onGoogleCredential} onError={setError} />
			<div className={bem.element('footer')}>
				Нет аккаунта?
				<button type='button' className={bem.element('link')} disabled={isLoading} onClick={() => onSwitch('register')}>
					Создать аккаунт
				</button>
			</div>
		</Form>
	);
}

export default LoginForm;
