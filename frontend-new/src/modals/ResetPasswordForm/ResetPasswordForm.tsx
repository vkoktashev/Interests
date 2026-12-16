import {LuArrowLeft} from 'react-icons/lu';
import type {AuthFormProps} from '../AuthModal';
import {useCallback, useState} from 'react';
import {useForm} from 'react-hook-form';

import {useBem, useComponents} from 'application/hooks';
import {Button, InputField, Form} from 'ui/form';

export function ResetPasswordForm(props: AuthFormProps) {
	const bem = useBem('auth-modal');
	const {http} = useComponents();
	const form = useForm({defaultValues: {email: ''}});
	const [error, setError] = useState('');
	const [isLoading, setLoading] = useState(false);

	const onSubmit = useCallback(async (values: {email: string}) => {
		setLoading(true);
		setError('');
		try {
			await http.send('PUT', '/users/auth/password_reset/', values);
			props.onSent(values.email);
		} catch (error) {
			const errorMessage = error?.response?.data?.error || __('Ошибка сервера');
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
	}, [http, props]);

	return (
		<Form methods={form} onSubmit={onSubmit} className={bem.element('form')}>
			<p className={bem.element('description')}>
				Укажите почту, с которой вы зарегистрировались. Мы пришлём ссылку для смены пароля.
			</p>
			<InputField
				type='email'
				name='email'
				label='Электронная почта'
				required
				placeholder='name@example.com'
				inputProps={{autoComplete: 'email'}}
			/>
			{error && <p className={bem.element('error')} role='alert'>{error}</p>}
			<Button type='submit' className={bem.element('primary')} disabled={isLoading}>
				{isLoading ? 'Отправляем…' : 'Отправить ссылку'}
			</Button>
			<button type='button' className={bem.element('link')} disabled={isLoading} onClick={() => props.onSwitch('login')}>
				<LuArrowLeft aria-hidden />Вернуться ко входу
			</button>
		</Form>
	);
}
