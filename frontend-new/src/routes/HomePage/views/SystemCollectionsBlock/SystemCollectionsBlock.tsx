import {CollectionCardsSkeleton} from 'ui/Skeleton/Skeleton';
import {useEditorialCollectionsQuery} from 'api/collectionsApi';
import {LuArrowRight} from 'react-icons/lu';
import {Link} from 'react-router';
import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_EDITORIAL_COLLECTIONS} from 'routing/paths';
import CollectionCard from '../../../../shared/CollectionCard/CollectionCard';
import './system-collections-block.scss';

function SystemCollectionsBlock() {
	const bem = useBem('home-page');
	const {currentData: data, isLoading, isError} = useEditorialCollectionsQuery();
	const collections = data || [];

	return (
		<section className={bem.element('section')}>
			<header className={bem.element('section-head')}>
				<h2 className={bem.element('section-title')}>Подборки редакции</h2>
				<Link className={bem.element('section-link')} to={getRouteHref(ROUTE_EDITORIAL_COLLECTIONS)}>
					Все подборки <LuArrowRight aria-hidden='true' />
				</Link>
			</header>
			{isLoading && !data ? (
				<CollectionCardsSkeleton className={bem.element('collections-grid')} count={3} />
			) : isError ? (
				<div className={bem.element('trending-empty')} role='status'>Не удалось загрузить подборки</div>
			) : collections.length > 0 ? (
				<div className={bem.element('collections-grid')}>
					{collections.slice(0, 3).map(collection => (
						<CollectionCard key={collection.id} collection={collection} />
					))}
				</div>
			) : (
				<div className={bem.element('trending-empty')}>Подборок редакции пока нет</div>
			)}
		</section>
	);
}

export default SystemCollectionsBlock;
