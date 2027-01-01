import {useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {LuArrowLeft, LuCheck, LuCircle, LuCircleCheck, LuKeyRound, LuLink2Off} from 'react-icons/lu';
import {Link, useSearchParams} from 'react-router';

import {useBem, useComponents, useDispatch} from 'application/hooks';
import LoginForm from 'modals/LoginForm';
import ResetPasswordForm from 'modals/ResetPasswordForm';
import {openModal} from 'reducers/dialogs';
import {ROUTE_ROOT, routePaths} from 'routing/paths';
import {Button, Form, PasswordField} from 'ui/form';
import './confirm-password-page.scss';

const MIN_LENGTH = 8;

function PasswordReset({token}: {token: string}) {
	const bem = useBem('confirm-password-page');
	const {http} = useComponents();
	const dispatch = useDispatch();
	const form = useForm({defaultValues: {password: '', passwordConfirm: ''}});
	const [password, confirmation] = useWatch({control: form.control, name: ['password', 'passwordConfirm']});
	const [state, setState] = useState<'form' | 'invalid' | 'done'>(token ? 'form' : 'invalid');
	const [error, setError] = useState('');
	const longEnough = password.length >= MIN_LENGTH;
	const hasOtherCharacters = /\D/.test(password);
	const matches = Boolean(confirmation) && password === confirmation;
	const canSave = longEnough && hasOtherCharacters && matches;
	const pending = form.formState.isSubmitting;
	const done = state === 'done';
	const Icon = done ? LuCircleCheck : state === 'invalid' ? LuLink2Off : LuKeyRound;

	async function save() {
		if (!canSave || !token) {return;}
		setError('');
		try {
			await http.send('PATCH', '/users/auth/confirm_password_reset/?reset_token=' + encodeURIComponent(token), {password});
			form.reset();
			setState('done');
		} catch (e) {
			const data = e?.response?.data;
			if (e?.response?.status === 400 && data?.error) {
				setState('invalid');
				return;
			}
			const message = Array.isArray(data?.password) ? data.password.join(' ') : data?.password;
			setError(message || 'Не удалось сохранить пароль. Попробуйте ещё раз.');
		}
	}

	return (
		<main className={bem.block()}>
			<div className={bem.element('panel')}>
				<Icon className={bem.element('icon', {done})} aria-hidden />
				<h1 aria-live='polite'>
					{done ? 'Пароль обновлён' : state === 'invalid' ? 'Ссылка недействительна' : 'Смена пароля'}
				</h1>
				{state === 'form' ? (
					<Form methods={form} onSubmit={save} className={bem.element('form')}>
						<PasswordField name='password' label='Новый пароль' disabled={pending}
							inputProps={{autoComplete: 'new-password', 'aria-describedby': 'password-rules', onInput: () => setError('')}} />
						<ul id='password-rules' className={bem.element('rules')}>
							<li className={bem.element('rule', {met: longEnough})}>
								{longEnough ? <LuCheck aria-hidden /> : <LuCircle aria-hidden />}Не менее {MIN_LENGTH} символов
							</li>
							<li className={bem.element('rule', {met: hasOtherCharacters})}>
								{hasOtherCharacters ? <LuCheck aria-hidden /> : <LuCircle aria-hidden />}Используйте не только цифры
							</li>
						</ul>
						<PasswordField name='passwordConfirm' label='Повторите пароль' disabled={pending}
							inputProps={{autoComplete: 'new-password', 'aria-describedby': 'password-match'}} />
						<p id='password-match' className={bem.element('match', {matches})} aria-live='polite'>
							{confirmation && (matches ? 'Пароли совпадают' : 'Пароли не совпадают')}
						</p>
						{error && <p className={bem.element('error')} role='alert'>{error}</p>}
						<Button type='submit' className={bem.element('action')} disabled={!canSave}
							isLoading={pending} label='Сохранить пароль' />
					</Form>
				) : (
					<>
						<p className={bem.element('message')}>
							{done ? 'Теперь вы можете войти в Interests с новым паролем.'
								: 'Запросите новое письмо и перейдите по ссылке из него, чтобы сменить пароль.'}
						</p>
						<Button className={bem.element('action')} label={done ? 'Войти' : 'Запросить новую ссылку'}
							onClick={() => dispatch(openModal(done ? LoginForm : ResetPasswordForm))} />
					</>
				)}
				<Link className={bem.element('back')} to={routePaths[ROUTE_ROOT]}><LuArrowLeft aria-hidden />На главную</Link>
			</div>
		</main>
	);
}

export default function ConfirmPasswordPage() {
	const [params] = useSearchParams();
	const token = params.get('token') || '';
	return <PasswordReset key={token} token={token} />;
}
