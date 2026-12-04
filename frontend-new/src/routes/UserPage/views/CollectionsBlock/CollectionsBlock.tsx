import React, {useMemo} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {Button, DropDownField, Form, InputField} from 'ui/form';
import RequestState from 'ui/RequestState/RequestState';
import {useBem, useFetch} from 'application/hooks';
import CollectionCard, {ICollection} from '../../../../shared/CollectionCard/CollectionCard';

import {ROUTE_COLLECTION_CREATE} from 'routing/paths';
import './collections-block.scss';

interface ICollectionsBlockProps {
	userId: number | string;
	isCurrentUser: boolean;
}

const SORT_OPTIONS = [
	{id: '-updated_at', label: 'По обновлению: новые'},
	{id: 'updated_at', label: 'По обновлению: старые'},
	{id: '-created_at', label: 'По созданию: новые'},
	{id: 'created_at', label: 'По созданию: старые'},
];
function CollectionsBlock(props: ICollectionsBlockProps) {
	const bem = useBem('profile-collections');
	const form = useForm({defaultValues: {ordering: '-updated_at', query: ''}});
	const [ordering, query] = useWatch({control: form.control, name: ['ordering', 'query']});
	const fetchConfig = useMemo(() => ({
		url: `/collections/?author_id=${props.userId}&progress_user_id=${props.userId}&ordering=${ordering}`,
		method: 'get',
	}), [ordering, props.userId]);
	const {data, isLoading, axiosError, fetch} = useFetch<ICollection[]>(fetchConfig);
	const collections = Array.isArray(data) ? data : [];
	const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU');
	const filteredCollections = collections.filter(collection =>
		collection.title.toLocaleLowerCase('ru-RU').includes(normalizedQuery));

	return (
		<div className={bem.block()}>
			<Form
				methods={form}
				className={bem.element('toolbar')}
			>
				<InputField
					name='query'
					label='Поиск по названию'
					placeholder='Название подборки'
					className={bem.element('search-field')}
				/>
				<div className={bem.element('toolbar-actions')}>
					<DropDownField
						name='ordering'
						label='Сортировка'
						items={SORT_OPTIONS}
						className={bem.element('sort-field')}
					/>

					{props.isCurrentUser && (
						<Button
							className={bem.element('create-button')}
							color='primary'
							toRoute={ROUTE_COLLECTION_CREATE}
						>
							Создать подборку
						</Button>
					)}
				</div>
			</Form>

			{isLoading ? (
				<RequestState status='loading' />
			) : axiosError || !Array.isArray(data) ? (
				<RequestState status='error' message='Не удалось загрузить подборки' onRetry={fetch} />
			) : filteredCollections.length > 0 ? (
				<div className={bem.element('grid')}>
					{filteredCollections.map(collection => (
						<CollectionCard key={collection.id} collection={collection} progressUserId={props.userId} />
					))}
				</div>
			) : (
				<RequestState status='empty' message={normalizedQuery ? 'По вашему запросу ничего не найдено' : 'Подборок пока нет'} />
			)}
		</div>
	);
}

export default CollectionsBlock;
