import {getApiErrorMessage} from 'application/api';
import {useCreateCollectionMutation} from 'api/collectionsApi';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useForm} from 'react-hook-form';
import {Button} from 'ui/form';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {useGoToRoute} from 'routing/navigation';
import {showNotification} from 'reducers/notifications';
import {openModal} from 'reducers/dialogs';

import LoginForm from '../../modals/LoginForm';
import CollectionEditor from 'shared/CollectionEditor/CollectionEditor';
import type {ICollectionDraft} from 'api/collectionsApi';
import type {ICollectionEditableItem} from 'shared/CollectionItemsEditor';
import {ROUTE_COLLECTION, ROUTE_USER} from 'routing/paths';

function CollectionCreatePage() {
	const bem = useBem('collection-editor');
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const user = useSelector(getUser);
	const form = useForm<ICollectionDraft>({
		defaultValues: {title: '', description: '', display_mode: 'mixed', privacy: 'public', is_system: false},
	});
	const {reset, formState: {isDirty}} = form;
	const [createCollection, {isLoading}] = useCreateCollectionMutation();
	const [error, setError] = useState('');
	const [items, setItems] = useState<ICollectionEditableItem[]>([]);
	const draftOwner = useRef(user?.id);

	const clearUnsavedChanges = useUnsavedChanges(Boolean(user?.id) && (isDirty || items.length > 0));

	useEffect(() => {
		if (!user?.id) {
			return;
		}
		if (draftOwner.current && draftOwner.current !== user.id) {
			reset();
			setItems([]);
			setError('');
		}
		draftOwner.current = user.id;
	}, [reset, user?.id]);

	const openProfileCollections = useCallback(() => {
		if (!user?.id) {
			return;
		}

		goToRoute(ROUTE_USER, {
			userId: user.id,
			tab: 'collections',
		}, false, true);
	}, [goToRoute, user?.id]);

	const onSubmit = useCallback(async (values: ICollectionDraft) => {
		setError('');

		try {
			const created = await createCollection({
				title: values.title.trim(),
				description: (values.description || '').trim(),
				display_mode: values.display_mode,
				privacy: values.privacy,
				is_system: values.is_system,
				items: items.map(item => ({
					media_type: item.type,
					object_id: item.order_id,
					caption: item.caption || '',
				})),
			}).unwrap();
			clearUnsavedChanges();
			reset();
			dispatch(showNotification('Подборка создана!', 'success'));
			if (values.is_system) {
				goToRoute(ROUTE_COLLECTION, {collectionId: created.id});
			} else {
				openProfileCollections();
			}
		} catch (requestError) {

			const errorMessage = getApiErrorMessage(requestError, 'title', 'description', 'detail', 'error')
				|| 'Не удалось создать подборку';
			setError(errorMessage);
		}
	}, [clearUnsavedChanges, dispatch, createCollection, goToRoute, items, openProfileCollections, reset]);

	if (!user?.id) {
		return (
			<div className={bem.block()}>
				<section className={bem.element('state')}>
					<h1>Создать подборку</h1>
					<p>Войдите в аккаунт, чтобы создавать подборки.</p>
					<Button color='primary' onClick={() => dispatch(openModal(LoginForm))}>Войти</Button>
				</section>
			</div>
		);
	}

	return (
		<CollectionEditor
			mode='create'
			canManageSystem={user.can_manage_system_collections}
			form={form}
			items={items}
			error={error}
			isSaving={isLoading}
			onSubmit={onSubmit}
			onCancel={openProfileCollections}
			onChange={setItems}
			onAdd={item => setItems(current => current.some(entry => (
				entry.type === item.type && entry.order_id === item.order_id
			)) ? current : [...current, item])}
			onRemove={item => setItems(current => current.filter(entry => (
				entry.type !== item.type || entry.order_id !== item.order_id
			)))}
		/>
	);
}

export default CollectionCreatePage;
