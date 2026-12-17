import {getApiErrorMessage} from 'application/api';
import {skipToken} from '@reduxjs/toolkit/query';
import {useCollectionQuery, useCollectionItemsMutation, useCollectionMetadataMutation, useReorderCollectionMutation} from 'api/collectionsApi';
import {isEqual} from 'lodash-es';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useForm} from 'react-hook-form';
import {Block, Lines, Rows, Skeleton} from 'ui/Skeleton/Skeleton';
import {useGoToRoute} from 'routing/navigation';
import {showNotification} from 'reducers/notifications';
import {getUser} from 'reducers/auth';
import {useParams} from 'react-router';
import {useBem, useDispatch, useSelector} from 'application/hooks';

import {ROUTE_COLLECTION} from 'routing/paths';
import CollectionEditor from 'shared/CollectionEditor/CollectionEditor';
import type {ICollectionDraft} from 'api/collectionsApi';
import type {ICollectionEditableItem as ICollectionItem} from 'shared/CollectionItemsEditor';

function CollectionEditForm({collectionId}: {collectionId?: string,}) {
	const bem = useBem('collection-editor');
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const currentUser = useSelector(getUser);
	const form = useForm<ICollectionDraft>();
	const {reset, formState: {isDirty}} = form;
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
	const isSystem = collection?.author.id === null;
	const canEdit = !!currentUser?.id && (collection?.author.id === currentUser.id
		|| (isSystem && currentUser.can_manage_system_collections));

	const clearUnsavedChanges = useUnsavedChanges(canEdit && !!collection && (isDirty || !isEqual(items, savedItems)));

	useEffect(() => {
		if (initialized.current || isLoading || !collection || !canEdit) return;
		initialized.current = true;
		reset({
			title: collection.title,
			description: collection.description || '',
			display_mode: collection.display_mode,
			privacy: collection.privacy,
			is_system: isSystem,
		});
		setItems(collection.ordered_items || []);
		setSavedItems(collection.ordered_items || []);
	}, [collection, isLoading, canEdit, isSystem, reset]);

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

	const onSubmit = useCallback(async (values: ICollectionDraft) => {
		if (!collection || !canEdit) {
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
				is_system: values.is_system,
			}}).unwrap();
			await reorderCollection({id: collection.id,
				items: items.map(item => ({
					media_type: item.type,
					object_id: item.order_id,
					caption: item.caption || '',
				})),
			}).unwrap();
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
	}, [clearUnsavedChanges, collection, dispatch, goToRoute, canEdit, items, reorderCollection, updateMetadata]);

	if (isLoading && !initialized.current) {
		return (
			<Skeleton className={bem.block()} label='Загрузка редактора подборки'>
				<div className={bem.element('header')}><Block width='min(100%, 320px)' height={36} /></div>
				<div className={bem.element('columns')}>
					<div className={bem.element('panel')}>
						<Lines count={1} />
						{[44, 112, 44, 44].map((height, index) => <Block key={index} height={height} />)}
					</div>
					<div className={bem.element('panel')}><Rows count={4} /></div>
				</div>
			</Skeleton>
		);
	}

	if (isError || !collection || !canEdit) {
		return (
			<div className={bem.block()}>
				<div className={bem.element('state')}>Редактирование этой подборки недоступно</div>
			</div>
		);
	}

	return (
		<CollectionEditor
			mode='edit'
			canManageSystem={currentUser.can_manage_system_collections}
			isSystem={isSystem}
			form={form}
			items={items}
			error={error}
			isSaving={isSaving}
			isUpdatingItems={isAddingItem || !!removingItemKey}
			onSubmit={onSubmit}
			onCancel={() => goToRoute(ROUTE_COLLECTION, {collectionId: collection.id})}
			onAdd={addItem}
			onRemove={removeItem}
			onChange={setItems}
		/>
	);
}

function CollectionEditPage() {
	const currentUser = useSelector(getUser);
	const {collectionId} = useParams();
	return <CollectionEditForm key={`${currentUser?.id}:${collectionId}`} collectionId={collectionId} />;
}

export default CollectionEditPage;
