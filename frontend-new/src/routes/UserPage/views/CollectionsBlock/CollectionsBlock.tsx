import {CollectionCardsSkeleton} from 'ui/Skeleton/Skeleton';
import {useForm, useWatch} from 'react-hook-form';
import {Button, Form, InputField} from 'ui/form';
import RequestState from 'ui/RequestState/RequestState';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';
import {useBem} from 'application/hooks';
import CollectionCard from '../../../../shared/CollectionCard/CollectionCard';

import {ROUTE_COLLECTION_CREATE} from 'routing/paths';
import {useProfileCollectionsQuery} from '../../profileApi';
import './collections-block.scss';

interface ICollectionsBlockProps {
	userId: number;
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
	const {currentData: data, isFetching, isError, refetch} = useProfileCollectionsQuery(
		{userId: props.userId, ordering},
		{refetchOnMountOrArgChange: true},
	);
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
					inputProps={{'aria-label': 'Поиск'}}
					placeholder='Поиск'
					fieldLayoutClassName={bem.element('search-field')}
				/>
				<Select value={ordering} onValueChange={value => form.setValue('ordering', value)}>
					<SelectTrigger className={bem.element('sort-field')} aria-label='Сортировка'>
						<SelectValue className={bem.element('sort-value')} />
					</SelectTrigger>
					<SelectContent>
						{SORT_OPTIONS.map(({id, label}) => (
							<SelectItem key={id} value={id}>{label}</SelectItem>
						))}
					</SelectContent>
				</Select>

				{props.isCurrentUser && (
					<Button
						className={bem.element('create-button')}
						color='primary'
						toRoute={ROUTE_COLLECTION_CREATE}
					>
						Создать подборку
					</Button>
				)}
			</Form>

			{isFetching && !data ? (
				<CollectionCardsSkeleton className={bem.element('grid')} />
			) : isError || !Array.isArray(data) ? (
				<RequestState status='error' message='Не удалось загрузить подборки' onRetry={refetch} />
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
