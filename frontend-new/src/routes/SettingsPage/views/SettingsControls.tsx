import {useController} from 'react-hook-form';
import type {FieldPathByValue} from 'react-hook-form';
import type {ReactNode} from 'react';
import type {IconType} from 'react-icons';

import type {ISettingsValues} from 'api/settingsApi';
import {useBem} from 'application/hooks';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';

interface SectionProps {
	title: string,
	icon: IconType,
	children: ReactNode,
}

export function Section({title, icon: Icon, children}: SectionProps) {
	const bem = useBem('settings-page');
	return (
		<section className={bem.element('section')}>
			<h2><Icon aria-hidden />{title}</h2>
			<div className={bem.element('options')}>{children}</div>
		</section>
	);
}

interface OptionProps {
	label: string,
	hint?: string,
	disabled?: boolean,
}

interface ChoiceProps extends OptionProps {
	name: FieldPathByValue<ISettingsValues, string>,
	items: {id: string, label: string}[],
}

export function Choice({name, label, hint, items, disabled}: ChoiceProps) {
	const bem = useBem('settings-page');
	const {field} = useController<ISettingsValues, typeof name>({name});
	return (
		<div className={bem.element('row', {choice: true})}>
			<div>{label}{hint && <p>{hint}</p>}</div>
			<Select value={field.value ?? ''} disabled={disabled} onValueChange={field.onChange}>
				<SelectTrigger className={bem.element('select')} aria-label={label}>
					<SelectValue placeholder='Выберите' />
				</SelectTrigger>
				<SelectContent>
					{items.map(item => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}
				</SelectContent>
			</Select>
		</div>
	);
}

interface ToggleProps extends OptionProps {
	name: FieldPathByValue<ISettingsValues, boolean>,
}

export function Toggle({name, label, hint, disabled}: ToggleProps) {
	const bem = useBem('settings-page');
	const {field} = useController<ISettingsValues, typeof name>({name});
	return (
		<label className={bem.element('row', {toggle: true, disabled})}>
			<span>{label}{hint && <small>{hint}</small>}</span>
			<input
				type='checkbox'
				role='switch'
				className={bem.element('switch')}
				name={name}
				ref={field.ref}
				checked={!!field.value}
				disabled={disabled}
				onBlur={field.onBlur}
				onChange={field.onChange}
			/>
		</label>
	);
}
