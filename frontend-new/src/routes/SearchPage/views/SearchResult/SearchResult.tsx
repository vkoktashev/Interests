import {useState} from 'react';
import {LuImageOff} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_STUDIO} from 'routing/paths';

import StatusBadge from '../../../../shared/StatusBadge';
import type {ISearchResultData} from '../searchTypes';

import './search-result.scss';

export default function SearchResult({result}: {result: ISearchResultData}) {
	const bem = useBem('search-result');
	const [failedPoster, setFailedPoster] = useState<string>();
	const hasPoster = result.poster && result.poster !== failedPoster;
	const hasMetadata = result.releaseDate || result.kindLabel || result.statusBadge || result.releaseStatusBadge;

	return (
		<li className={bem.block({user: result.isAvatar, studio: result.route === ROUTE_STUDIO})}>
			<Link
				to={getRouteHref(result.route, result.routeParams)}
				title={result.name}
				className={bem.element('link')}
			>
				<div className={bem.element('cover')} aria-hidden='true'>
					{hasPoster ? (
						<img
							className={bem.element('image')}
							src={result.poster}
							alt=''
							loading='lazy'
							decoding='async'
							onError={() => setFailedPoster(result.poster)}
						/>
					) : (
						<LuImageOff className={bem.element('placeholder')} />
					)}
				</div>
				<div className={bem.element('body')}>
					<h2 className={bem.element('name')}>{result.name}</h2>
					{hasMetadata && (
						<div className={bem.element('meta')}>
							{result.releaseDate && <span className={bem.element('date')}>{result.releaseDate}</span>}
							{result.kindLabel && <span className={bem.element('kind')}>{result.kindLabel}</span>}
							{result.statusBadge && <StatusBadge size='sm' label={result.statusBadge.label} tone={result.statusBadge.tone} />}
							{result.releaseStatusBadge && (
								<StatusBadge size='sm' label={result.releaseStatusBadge.label} tone={result.releaseStatusBadge.tone} />
							)}
						</div>
					)}
					{result.genres && (
						<p className={bem.element('detail')}>
							<span className={bem.element('detail-label')}>Жанры:</span> {result.genres}
						</p>
					)}
					{result.platforms && (
						<p className={bem.element('detail')}>
							<span className={bem.element('detail-label')}>Платформы:</span> {result.platforms}
						</p>
					)}
					{result.overview && <p className={bem.element('detail')}>{result.overview}</p>}
				</div>
			</Link>
		</li>
	);
}
