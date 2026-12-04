import React, {useCallback, useMemo, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {Button, Form, PasswordField} from 'ui/form';
import {useBem, useComponents} from '@steroidsjs/core/hooks';
import './confirm-password-page.scss';
import {ROUTE_ROOT} from '../index';

function ConfirmPasswordPage() {
	const bem = useBem('confirm-password-page');
	const {http} = useComponents();
	const form = useForm({defaultValues: {password: '', passwordConfirm: ''}});
	const formValues = useWatch({control: form.control});
	const [state, setState] = useState('');

	const params = useMemo(() => new URLSearchParams(window.location.search), []);
	const token = params.get("token");
	const hasToken = !!token;
	const isDone = state === 'done';
	const isError = state.startsWith('error:');
	const errorText = isError ? state.replace(/^error:\s*/, '') : '';
	const passwordsMismatch = !!formValues?.passwordConfirm?.length && formValues?.password !== formValues?.passwordConfirm;
	const passwordTooShort = !!formValues?.password?.length && formValues?.password?.length < 6;
	const isSubmitDisabled = !hasToken
		|| isDone
		|| passwordTooShort
		|| passwordsMismatch
		|| formValues.password !== formValues.passwordConfirm
		|| !formValues?.password?.length;

	const onSubmit = useCallback((values) => {
		if (!token) {
			setState(`error: ${__('Некорректная ссылка для сброса пароля')}`);
			return;
		}
		if (isSubmitDisabled) {
			return;
		}

		return http
			.send('PATCH', `/users/auth/confirm_password_reset/?reset_token=${token}`, values)
			.then(() => setState('done'))
			.catch(e => {
				const errors = Object.values(e?.response?.data || {}).flat().flat().join('\n');
				setState(`error: ${errors || __('Не удалось обновить пароль')}`);
			});
	}, [http, isSubmitDisabled, token]);

	return (
		<div className={bem.block()}>
			<div className={bem.element('body')}>
				<Form
					methods={form}
					onSubmit={onSubmit}
					className={bem.element('form')}
				>
					<div className={bem.element('intro')}>
						<div className={bem.element('intro-title')}>{__('Обновить пароль')}</div>
						<div className={bem.element('intro-text')}>
							{__('Задайте новый пароль для аккаунта. После сохранения можно будет войти с ним в приложение.')}
						</div>
					</div>

					{!hasToken && (
						<p className={bem.element('fail')}>
							{__('Некорректная ссылка для сброса пароля')}
						</p>
					)}

					{isError && (
						<p className={bem.element('fail')}>
							{errorText}
						</p>
					)}

					{isDone && (
						<div className={bem.element('success-card')}>
							<div className={bem.element('success-title')}>{__('Пароль обновлён')}</div>
							<div className={bem.element('success-text')}>
								{__('Теперь вы можете войти в аккаунт с новым паролем.')}
							</div>
							<div className={bem.element('actions')}>
								<Button
									tag='a'
									toRoute={ROUTE_ROOT}
									className={bem.element('secondary-button')}
									label={__('На главную')}
								/>
							</div>
						</div>
					)}

					{!isDone && (
						<>
							<div className={bem.element('fields')}>
								<PasswordField
									name='password'
									label={__('Новый пароль')}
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
								<div className={bem.element('hint', {error: passwordsMismatch, ok: !!formValues?.passwordConfirm && !passwordsMismatch})}>
									{passwordsMismatch
										? __('Пароли не совпадают')
										: (formValues?.passwordConfirm ? __('Пароли совпадают') : __('Повторите пароль для проверки'))}
								</div>
							</div>

							<div className={bem.element('footer')}>
								<div className={bem.element('actions')}>
									<Button
										type='submit'
										className={bem.element('button')}
										disabled={isSubmitDisabled}
										label={__('Обновить пароль')}
									/>
								</div>
							</div>
						</>
					)}
				</Form>
			</div>
		</div>
	);
}

export default ConfirmPasswordPage;
