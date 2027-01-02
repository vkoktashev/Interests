import {useState} from 'react';
import {LuImageOff} from 'react-icons/lu';
import {Link as RouterLink} from 'react-router';

import {useBem} from 'application/hooks';

import StatusBadge from '../StatusBadge';
import './media-tile.scss';

import type {IMediaStatusBadge} from '../mediaStatus';
import type {ReactNode} from 'react';

interface IMediaTileProps {
	title: string,
	poster?: string,
	href?: string,
	to?: string,
	score?: ReactNode,
	status?: string,
	detail?: string,
	releaseStatus?: IMediaStatusBadge | null,
	comment?: string,
	coverAction?: ReactNode,
}

export default function MediaTile({
	title,
	poster,
	href,
	to,
	score,
	status,
	detail,
	releaseStatus,
	comment,
	coverAction,
}: IMediaTileProps) {
	const bem = useBem('media-tile');
	const [failedPoster, setFailedPoster] = useState<string>();
	const hasPoster = poster && poster !== failedPoster;
	const displayTitle = title || 'Без названия';
	const statusActive = status === 'Играю' || status === 'Смотрю';
	const titleProps = {
		className: bem.element('link'),
		title: displayTitle,
	};
	const titleLabel = <span className={bem.element('title')}>{displayTitle}</span>;

	return (
		<li className={bem.block()}>
			<div className={bem.element('cover')}>
				{hasPoster
					? (
						<img
							className={bem.element('poster')}
							src={poster}
							alt=''
							loading='lazy'
							decoding='async'
							onError={() => setFailedPoster(poster)}
						/>
					)
					: (
						<LuImageOff
							className={bem.element('placeholder')}
							aria-hidden='true'
						/>
					)}
				{(score || status || detail || releaseStatus) && (
					<div className={bem.element('cover-details')}>
						{score && <span className={bem.element('score')}>{score}</span>}
						{status && <span className={bem.element('chip', {active: statusActive})}>{status}</span>}
						{detail && <span className={bem.element('chip')}>{detail}</span>}
						{releaseStatus && (
							<StatusBadge
								className={bem.element('status-chip')}
								label={releaseStatus.label}
								tone={releaseStatus.tone}
								size='sm'
							/>
						)}
					</div>
				)}
				{coverAction && <div className={bem.element('cover-action')}>{coverAction}</div>}
			</div>
			<div className={bem.element('caption')}>
				{to
					? (
						<RouterLink
							{...titleProps}
							to={to}
						>
							{titleLabel}
						</RouterLink>
					)
					: (
						<a
							{...titleProps}
							href={href || '#'}
						>
							{titleLabel}
						</a>
					)}
			</div>
			{comment?.trim() && <p className={bem.element('comment')}>{comment}</p>}
		</li>
	);
}
