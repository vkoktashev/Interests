import {useLayoutEffect, useRef} from 'react';
import {useWatch} from 'react-hook-form';
import {LuGlobe, LuLayers, LuListOrdered, LuListPlus, LuLockKeyhole} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import {Button, CheckboxField, Form, InputField, TextField} from 'ui/form';

import SegmentedControl from '../SegmentedControl/SegmentedControl';
import CollectionItemsEditor from '../CollectionItemsEditor';
import CollectionContentSearch from './CollectionContentSearch';

import './collection-editor.scss';

import type {ICollectionEditableItem} from '../CollectionItemsEditor';
import type {ICollectionDraft} from 'api/collectionsApi';
import type {UseFormReturn} from 'react-hook-form';

interface Props {
	mode: 'create' | 'edit',
	form: UseFormReturn<ICollectionDraft>,
	items: ICollectionEditableItem[],
	error: string,
	isSaving: boolean,
	isUpdatingItems?: boolean,
	canManageSystem?: boolean,
	isSystem?: boolean,
	onAdd: (item: ICollectionEditableItem) => void | Promise<void>,
	onRemove: (item: ICollectionEditableItem) => void,
	onChange: (items: ICollectionEditableItem[]) => void,
	onCancel: () => void,
	onSubmit: (values: ICollectionDraft) => Promise<void>,
}

const SETTINGS = [
	{
		name: 'display_mode',
		label: 'Порядок показа',
		options: [
			{value: 'mixed', label: 'Общий список', icon: LuListOrdered},
			{value: 'grouped', label: 'По категориям', icon: LuLayers},
		],
	},
	{
		name: 'privacy',
		label: 'Приватность',
		options: [
			{value: 'public', label: 'Публичная', icon: LuGlobe},
			{value: 'private', label: 'Приватная', icon: LuLockKeyhole},
		],
	},
] as const;

export default function CollectionEditor(props: Props) {
	const bem = useBem('collection-editor');
	const {mode, form, items, error, isSaving, isUpdatingItems, onAdd, onRemove, onChange, onCancel, onSubmit} = props;
	const [title, displayMode, privacy] = useWatch({control: form.control, name: ['title', 'display_mode', 'privacy']});
	const headerRef = useRef<HTMLElement>(null);
	const editorRef = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const header = headerRef.current;
		const editor = editorRef.current;
		const measure = () => editor.style.setProperty('--editor-header-height', header.offsetHeight + 'px');
		const observer = new ResizeObserver(measure);
		measure();
		observer.observe(header);
		return () => observer.disconnect();
	}, []);

	const creating = mode === 'create';
	const busy = isSaving || isUpdatingItems;
	const canSave = !!title?.trim() && !busy;

	return (
		<div ref={editorRef} className={bem.block()}>
			<Form methods={form} onSubmit={values => canSave ? onSubmit(values) : undefined}>
				<header ref={headerRef} className={bem.element('header')}>
					<h1>{creating ? 'Создать подборку' : 'Редактировать подборку'}</h1>
					<div className={bem.element('actions')}>
						<Button type='button' color='secondary' onClick={onCancel} disabled={busy}>Отмена</Button>
						<Button type='submit' color='primary' disabled={!canSave}>
							{creating ? (isSaving ? 'Создаём…' : 'Создать подборку') : (isSaving ? 'Сохраняем…' : 'Сохранить')}
						</Button>
					</div>
					{error && <p className={bem.element('error')} role='alert'>{error}</p>}
				</header>

				<div className={bem.element('columns')}>
					<section className={bem.element('panel', {settings: true})}>
						<h2>О подборке</h2>
						<InputField
							name='title'
							label='Название'
							placeholder='Например, Лучшие фильмы года'
							inputProps={{autoComplete: 'off', autoFocus: creating, maxLength: 200}}
							disabled={isSaving}
							required
						/>
						<TextField
							name='description'
							label='Описание'
							placeholder='О чём эта подборка'
							inputProps={{maxLength: 2000, rows: 3}}
							disabled={isSaving}
						/>
						{SETTINGS.map(setting => (
							<fieldset key={setting.name} className={bem.element('setting')} disabled={isSaving}>
								<legend>{setting.label}</legend>
								<SegmentedControl
									className={bem.element('options')}
									label={setting.label}
									value={setting.name === 'privacy' ? privacy : displayMode}
									radio={form.register(setting.name)}
									options={setting.options.map(({value, label, icon: Icon}) => ({
										value, label: <><Icon aria-hidden />{label}</>,
									}))}
								/>
							</fieldset>
						))}
						{props.canManageSystem && (
							<div className={bem.element('system')}>
								{props.isSystem ? <strong>Системная подборка</strong> : (
									<CheckboxField name='is_system' label='Системная подборка' disabled={isSaving} />
								)}
								<p>{props.isSystem
									? 'Подборка принадлежит редакции. Её могут редактировать администраторы.'
									: 'Подборка останется без автора. Публичная появится в разделе редакции.'}</p>
							</div>
						)}
					</section>

					<section className={bem.element('panel')}>
						<h2>В подборке <span className={bem.element('count')}>{items.length}</span></h2>
						{!creating && (
							<p className={bem.element('notice')}>Добавление и удаление сохраняются сразу. После изменения порядка или подписей нажмите «Сохранить».</p>
						)}
						<CollectionContentSearch selectedItems={items} onAdd={onAdd} disabled={busy} />
						{items.length ? (
							<CollectionItemsEditor
								items={items}
								displayMode={displayMode}
								isDisabled={busy}
								onChange={onChange}
								onRemove={onRemove}
							/>
						) : (
							<div className={bem.element('empty')}>
								<LuListPlus aria-hidden='true' />
								<strong>В подборке пока ничего нет</strong>
								<span>Найдите игру, фильм или сериал через поиск выше.</span>
							</div>
						)}
					</section>
				</div>
			</Form>
		</div>
	);
}
