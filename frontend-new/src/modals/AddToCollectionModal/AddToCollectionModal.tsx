import type {ICollectionListItem} from 'api/collectionsApi';
import {getApiErrorMessage} from 'application/api';
import {useEditableCollectionsQuery, useCollectionItemsMutation} from 'api/collectionsApi';
import React, {useState} from 'react';
import Modal from 'ui/Modal/Modal';
import {IModalProps} from 'ui/Modal/Modal';
import {Button} from 'ui/form';
import Loader from 'ui/Loader/Loader';
import {useGoToRoute} from 'routing/navigation';
import {showNotification} from 'reducers/notifications';
import {useBem, useDispatch} from 'application/hooks';

import {ROUTE_COLLECTION_CREATE} from 'routing/paths';
import type {TCollectionMediaType} from '../../shared/AddToCollectionButton';
import './add-to-collection-modal.scss';

interface IAddToCollectionModalProps extends IModalProps {
	mediaType: TCollectionMediaType;
	objectId: number;
	mediaName: string;
}

function AddToCollectionModal(props: IAddToCollectionModalProps) {
	const bem = useBem('add-to-collection-modal');
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const [loadingCollectionId, setLoadingCollectionId] = useState<number>();
	const [addError, setAddError] = useState('');
	const media = {media_type: props.mediaType, object_id: props.objectId};
	const {currentData: data, isFetching: isLoading, isError, refetch} = useEditableCollectionsQuery(media);
	const [changeItems] = useCollectionItemsMutation();
	const collections = data || [];

	const addToCollection = async (collection: ICollectionListItem) => {
		setAddError('');
		setLoadingCollectionId(collection.id);

		try {
			await changeItems({id: collection.id, action: 'add_item', item: media}).unwrap();
			await refetch();
			dispatch(showNotification(`Добавлено в подборку «${collection.title}»`, 'success'));
		} catch (requestError) {

			setAddError(getApiErrorMessage(requestError, 'error', 'detail') || 'Не удалось добавить в подборку');
		} finally {
			setLoadingCollectionId(undefined);
		}
	};

	const openCollectionCreatePage = () => {
		props.onClose();
		goToRoute(ROUTE_COLLECTION_CREATE);
	};

	return (
		<Modal
			{...props}
			size='sm'
			title='Добавить в подборку'
			className={bem.block()}
			onClose={props.onClose}
		>
			<div className={bem.element('body')}>
				<div className={bem.element('media-name')}>{props.mediaName}</div>

				{!!addError && (
					<div className={bem.element('error')}>{addError}</div>
				)}

				{isLoading && !data ? (
					<div className={bem.element('state')}><Loader /></div>
				) : isError ? (
					<div className={bem.element('state')}>Не удалось загрузить подборки</div>
				) : collections.length > 0 ? (
					<div className={bem.element('list')}>
						{collections.map(collection => (
							<div className={bem.element('row')} key={collection.id}>
								<span className={bem.element('collection-title')}>{collection.title}</span>
								<Button
									className={bem.element('add-button')}
									size='sm'
									color={collection.contains_item ? 'secondary' : 'primary'}
									disabled={collection.contains_item || loadingCollectionId !== undefined}
									onClick={() => addToCollection(collection)}
								>
									{collection.contains_item
										? 'Добавлено'
										: (loadingCollectionId === collection.id ? 'Добавляем...' : 'Добавить')}
								</Button>
							</div>
						))}
					</div>
				) : (
					<div className={bem.element('state')}>
						У вас пока нет подборок
					</div>
				)}

				<div className={bem.element('footer')}>
					<Button
						className={bem.element('create-button')}
						color='secondary'
						onClick={openCollectionCreatePage}
					>
						Создать новую подборку
					</Button>
				</div>
			</div>
		</Modal>
	);
}

export default AddToCollectionModal;
