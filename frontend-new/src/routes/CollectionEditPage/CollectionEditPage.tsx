import {getApiErrorMessage} from 'application/api';
import {skipToken} from '@reduxjs/toolkit/query';
import {useCollectionQuery, useCollectionItemsMutation, useCollectionMetadataMutation, useReorderCollectionMutation} from 'api/collectionsApi';
import {isEqual} from 'lodash-es';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {Button, DropDownField, Form, InputField, TextField} from 'ui/form';
import {Block, Lines, Rows, Skeleton} from 'ui/Skeleton/Skeleton';
import {useGoToRoute} from 'routing/navigation';
import {showNotification} from 'reducers/notifications';
import {getUser} from 'reducers/auth';
import {useParams} from 'react-router';
import {useBem, useDispatch, useSelector} from 'application/hooks';

import {ROUTE_COLLECTION} from 'routing/paths';
import CollectionItemsEditor, {ICollectionEditableItem} from '../../shared/CollectionItemsEditor';
import CollectionContentSearch from '../CollectionCreatePage/CollectionContentSearch';
import './collection-edit-page.scss';

type TDisplayMode = 'mixed' | 'grouped';
type TPrivacy = 'public' | 'private';
type ICollectionItem = ICollectionEditableItem;

interface ICollectionFormValues {
	title: string,
	description: string,
	display_mode: TDisplayMode,
	privacy: TPrivacy,
}
const DISPLAY_MODE_ITEMS = [
	{id: 'mixed', label: 'Смешанная'},
	{id: 'grouped', label: 'Раздельная'},
];
const PRIVACY_ITEMS = [
	{id: 'public', label: 'Публичная'},
	{id: 'private', label: 'Приватная'},
];
function CollectionEditForm({collectionId}: {collectionId?: string,}) {
	const bem = useBem('collection-edit-page');
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const currentUser = useSelector(getUser);
	const form = useForm<ICollectionFormValues>();
	const {reset, formState: {isDirty}} = form;
	const formValues = useWatch({control: form.control});
	const [items, setItems] = useState<ICollectionItem[]>([]);
	const [savedItems, setSavedItems] = useState<ICollectionItem[]>([]);
	const [isSaving, setSaving] = useState(false);
	const [isAddingItem, setAddingItem] = useState(false);
	const [removingItemKey, setRemovingItemKey] = useState('');
	const [error, setError] = useState('');
	const {currentData: collection, isFetching: isLoading, isError} = useCollectionQuery(
		collectionId ? {id: collectionId} : skipToken,
		{refetchOnMountOrArgChange: true},
	);
	const [changeItems] = useCollectionItemsMutation();
	const [updateMetadata] = useCollectionMetadataMutation();
	const [reorderCollection] = useReorderCollectionMutation();
	const initialized = useRef(false);
	const isOwner = collection?.author?.id === currentUser?.id;
	const title = formValues?.title?.trim() || '';
	const displayMode = (formValues?.display_mode || collection?.display_mode) as TDisplayMode;

	const clearUnsavedChanges = useUnsavedChanges(isOwner && !!collection && (isDirty || !isEqual(items, savedItems)));

	useEffect(() => {
		if (initialized.current || isLoading || !collection || !isOwner) return;
		initialized.current = true;
		reset({
			title: collection.title,
			description: collection.description || '',
			display_mode: collection.display_mode,
			privacy: collection.privacy,
		});
		setItems(collection.ordered_items || []);
		setSavedItems(collection.ordered_items || []);
	}, [collection, isLoading, isOwner, reset]);

	const addItem = useCallback(async (item: ICollectionItem) => {
		if (items.some(currentItem => (
			currentItem.type === item.type && currentItem.order_id === item.order_id
		))) {
			return;
		}

		setError('');
		setAddingItem(true);
		try {
			await changeItems({id: collection.id, action: 'add_item', item: {media_type: item.type, object_id: item.order_id}}).unwrap();
			setItems(currentItems => [...currentItems, item]);
			setSavedItems(currentItems => [...currentItems, item]);
		} catch (requestError) {

			setError(
				getApiErrorMessage(requestError, 'error', 'detail')
					|| 'Не удалось добавить элемент',
			);
			throw requestError;
		} finally {
			setAddingItem(false);
		}
	}, [changeItems, collection?.id, items]);

	const removeItem = useCallback(async (item: ICollectionItem) => {
		if (!window.confirm(`Удалить «${item.name}» из подборки?`)) {
			return;
		}

		const itemKey = `${item.type}-${item.order_id}`;
		setError('');
		setRemovingItemKey(itemKey);
		try {
			await changeItems({id: collection.id, action: 'remove_item', item: {media_type: item.type, object_id: item.order_id}}).unwrap();
			setItems(currentItems => currentItems.filter(currentItem => (
				currentItem.type !== item.type || currentItem.order_id !== item.order_id
			)));
			setSavedItems(currentItems => currentItems.filter(currentItem => (
				currentItem.type !== item.type || currentItem.order_id !== item.order_id
			)));
			dispatch(showNotification('Элемент удалён из подборки', 'success'));
		} catch (requestError) {

			setError(
				getApiErrorMessage(requestError, 'error', 'detail')
				|| 'Не удалось удалить элемент',
			);
		} finally {
			setRemovingItemKey('');
		}
	}, [changeItems, collection?.id, dispatch]);

	const onSubmit = useCallback(async (values: ICollectionFormValues) => {
		if (!collection || !isOwner) {
			return;
		}

		setError('');
		setSaving(true);
		try {
			await updateMetadata({id: collection.id, values: {
				title: values.title.trim(),
				description: (values.description || '').trim(),
				display_mode: values.display_mode,
				privacy: values.privacy,
			}}).unwrap();
			await reorderCollection({id: collection.id,
				items: items.map(item => ({
					media_type: item.type,
					object_id: item.order_id,
					caption: item.caption || '',
				})),
			});
		} catch (requestError) {

			setError(
				getApiErrorMessage(requestError, 'title', 'description', 'error', 'detail')
				|| 'Не удалось сохранить подборку',
			);
			return;
		} finally {
			setSaving(false);
		}

		clearUnsavedChanges();
		dispatch(showNotification('Подборка обновлена!', 'success'));
		goToRoute(ROUTE_COLLECTION, {collectionId: collection.id});
	}, [clearUnsavedChanges, collection, dispatch, goToRoute, isOwner, items, reorderCollection, updateMetadata]);

	if (isLoading && !initialized.current) {
		return (
			<Skeleton className={bem.block()} label='Загрузка редактора подборки'>
				<div className={bem.element('body')}>
					<div className={bem.element('header')}>
						<Lines count={1} />
						<Block width='min(100%, 320px)' height={32} />
					</div>
					<div className={bem.element('form')}>
						<div className={bem.element('fields')}>
							{[44, 112, 44, 44].map((height, index) => (
								<div key={index} className={index < 2 ? bem.element('wide-field') : undefined}>
									<Lines count={1} />
									<Block height={height} />
								</div>
							))}
						</div>
						<Rows count={3} />
					</div>
				</div>
			</Skeleton>
		);
	}

	if (isError || !collection || !isOwner) {
		return (
			<div className={bem.block()}>
				<div className={bem.element('state')}>
					Редактирование этой подборки недоступно
				</div>
			</div>
		);
	}

	return (
		<div className={bem.block()}>
			<div className={bem.element('body')}>
				<header className={bem.element('header')}>
					<div className={bem.element('eyebrow')}>Подборки</div>
					<h1 className={bem.element('title')}>Редактировать подборку</h1>
				</header>

				<Form
					methods={form}
					onSubmit={onSubmit}
					className={bem.element('form')}
				>
					<div className={bem.element('fields')}>
						<div className={bem.element('wide-field')}>
							<InputField
								name='title'
								label='Название'
								className={bem.element('field')}
								inputProps={{maxLength: 200, autoComplete: 'off'}}
								required
							/>
						</div>
						<div className={bem.element('wide-field')}>
							<TextField
								name='description'
								label='Описание'
								placeholder='О чём эта подборка'
								className={bem.element('field')}
								inputProps={{maxLength: 2000, rows: 3}}
							/>
						</div>
						<DropDownField
							name='display_mode'
							label='Тип подборки'
							items={DISPLAY_MODE_ITEMS}
							className={bem.element('field')}
						/>
						<DropDownField
							name='privacy'
							label='Приватность'
							items={PRIVACY_ITEMS}
							className={bem.element('field')}
						/>
					</div>

					<section className={bem.element('order-section')}>
						<h2 className={bem.element('section-title')}>Контент</h2>
						<div className={bem.element('content-search')}>
							<CollectionContentSearch
								selectedItems={items}
								onAdd={addItem}
							/>
						</div>

						{items.length > 0 ? (
							<CollectionItemsEditor
								items={items}
								displayMode={displayMode}
								isDisabled={isAddingItem || !!removingItemKey}
								onChange={setItems}
								onRemove={removeItem}
							/>
						) : (
							<div className={bem.element('empty')}>В подборке пока нет контента</div>
						)}
					</section>

					{!!error && <div className={bem.element('error')}>{error}</div>}

					<div className={bem.element('actions')}>
						<Button
							type='button'
							color='secondary'
							toRoute={ROUTE_COLLECTION}
							toRouteParams={{collectionId: collection.id}}
							className={bem.element('cancel-button')}
						>
							Отмена
						</Button>
						<Button
							type='submit'
							color='primary'
							disabled={!title || isSaving || isAddingItem || !!removingItemKey}
							className={bem.element('submit-button')}
						>
							{isSaving ? 'Сохраняем...' : 'Сохранить'}
						</Button>
					</div>
				</Form>
			</div>
		</div>
	);
}

function CollectionEditPage() {
	const currentUser = useSelector(getUser);
	const {collectionId} = useParams();
	return <CollectionEditForm key={`${currentUser?.id}:${collectionId}`} collectionId={collectionId} />;
}

export default CollectionEditPage;
