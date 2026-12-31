import {skipToken} from '@reduxjs/toolkit/query';
import {useState} from 'react';
import {LuCheck, LuPlus} from 'react-icons/lu';
import {MdPlaylistAdd} from 'react-icons/md';

import {collectionsApi, useCollectionItemsMutation, useEditableCollectionsQuery} from 'api/collectionsApi';
import type {ITitleTarget} from 'api/mediaApi';
import {getApiErrorMessage, isCancelledApiError} from 'application/api';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import LoginForm from 'modals/LoginForm';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {showNotification} from 'reducers/notifications';
import {useGoToRoute} from 'routing/navigation';
import {ROUTE_COLLECTION_CREATE} from 'routing/paths';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from 'ui/DropdownMenu/DropdownMenu';

import './add-to-collection-button.scss';

import type {ICollectionListItem} from 'api/collectionsApi';

export type TCollectionMediaType = 'game' | 'movie' | 'show';

interface IAddToCollectionButtonProps {
	mediaType: TCollectionMediaType,
	objectId: number,
	mediaName: string,
	className?: string,
}

type CollectionChoicesProps =
	| Pick<IAddToCollectionButtonProps, 'mediaType' | 'objectId'>
	| {target: ITitleTarget, collections?: ICollectionListItem[]};

export function CollectionChoices(props: CollectionChoicesProps) {
	const bem = useBem('collection-choices');
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const media = 'target' in props ? props.target : {media_type: props.mediaType, object_id: props.objectId};
	const {currentData, isError, refetch} = useEditableCollectionsQuery('media_type' in media ? media : skipToken);
	const collections = 'target' in props ? props.collections : currentData;
	const [changeItems, {isLoading, originalArgs}] = useCollectionItemsMutation();
	const [error, setError] = useState('');

	const toggleCollection = async (collection: ICollectionListItem) => {
		const removing = collection.contains_item;
		const action = removing ? 'remove_item' : 'add_item';
		setError('');
		try {
			await changeItems({id: collection.id, action, item: media}).unwrap();
			if ('media_type' in media) {
				dispatch(collectionsApi.util.updateQueryData('editableCollections', media, choices => {
					const choice = choices.find(item => item.id === collection.id);
					if (choice) {
						choice.contains_item = !removing;
					}
				}));
			}
			const message = removing ? 'Удалено из подборки' : 'Добавлено в подборку';
			dispatch(showNotification(`${message} «${collection.title}»`, 'success'));
		} catch (requestError) {
			if (!isCancelledApiError(requestError)) {
				const fallback = removing ? 'Не удалось удалить из подборки' : 'Не удалось добавить в подборку';
				setError(getApiErrorMessage(requestError, 'error', 'detail') || fallback);
			}
		}
	};

	return (
		<>
			{error && <div role='alert' className={bem.element('error')}>{error}</div>}
			{!collections && !isError ? (
				<div className={bem.element('state')} role='status'>Загрузка подборок…</div>
			) : isError ? (
				<DropdownMenuItem onSelect={event => {
					event.preventDefault();
					void refetch();
				}}>
					Не удалось загрузить. Повторить
				</DropdownMenuItem>
			) : collections?.length ? (
				<div className={bem.element('list')}>
					{collections.map(collection => {
						const pending = isLoading && originalArgs?.id === collection.id;
						return (
							<DropdownMenuItem
								key={collection.id}
								className={bem.element('item', {added: collection.contains_item})}
								textValue={collection.title}
								title={collection.contains_item ? 'Удалить из подборки' : 'Добавить в подборку'}
								disabled={isLoading}
								onSelect={event => {
									event.preventDefault();
									void toggleCollection(collection);
								}}
							>
								<span>{collection.title}</span>
								{pending ? '…' : collection.contains_item
									? <LuCheck aria-label='Удалить из подборки' />
									: <LuPlus aria-label='Добавить в подборку' />}
							</DropdownMenuItem>
						);
					})}
				</div>
			) : (
				<div className={bem.element('state')}>У вас пока нет своих подборок</div>
			)}
			<DropdownMenuSeparator />
			<DropdownMenuItem className={bem.element('create')} onSelect={() => goToRoute(ROUTE_COLLECTION_CREATE)}>
				<LuPlus aria-hidden='true' /> Создать подборку
			</DropdownMenuItem>
		</>
	);
}

export default function AddToCollectionButton(props: IAddToCollectionButtonProps) {
	const bem = useBem('add-to-collection-button');
	const dispatch = useDispatch();
	const choices = useBem('collection-choices');
	const user = useSelector(getUser);
	const trigger = (
		<button
			type='button'
			className={bem.element('button')}
			onClick={user?.id ? undefined : () => dispatch(openModal(LoginForm))}
			title='Добавить в подборку'
			aria-label='Добавить в подборку'
		>
			<MdPlaylistAdd className={bem.element('icon')} aria-hidden='true' />
		</button>
	);

	return (
		<div className={bem(bem.block(), props.className)}>
			{user?.id ? (
				<DropdownMenu key={`${user.id}-${props.mediaType}-${props.objectId}`}>
					<DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
					<DropdownMenuContent className={choices.block()} align='end' collisionPadding={10} aria-label='Добавить в подборку'>
						<div className={choices.element('name')}>{props.mediaName}</div>
						<CollectionChoices {...props} />
					</DropdownMenuContent>
				</DropdownMenu>
			) : trigger}
		</div>
	);
}
