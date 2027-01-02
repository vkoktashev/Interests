import {useBem, useSelector} from 'application/hooks';
import {Skeleton} from 'ui/Skeleton/Skeleton';
import {getUser} from 'reducers/auth';

import './show-detail-skeleton.scss';

interface IShowDetailSkeletonProps {
	page: 'episode-page' | 'season-page',
}

export default function ShowDetailSkeleton({page}: IShowDetailSkeletonProps) {
	const user = useSelector(getUser);
	const isSeason = page === 'season-page';
	const layout = useBem(page);
	const bem = useBem('show-detail-skeleton');

	const description = (
		<div className={layout.element('overview')}>
			<span className={bem.element('line')} />
			<span className={bem.element('line', {short: true})} />
		</div>
	);

	return (
		<Skeleton
			className={bem(layout.block(), bem.block())}
			label={isSeason ? 'Загрузка сезона' : 'Загрузка серии'}
		>
			<div aria-hidden='true'>
				<div className={layout.element('path')}>
					<span className={bem.element('crumb')} />
					<span className={bem.element('crumb', {short: true})} />
					{!isSeason && <span className={bem.element('crumb', {short: true})} />}
				</div>

				<div className={layout.element('intro')}>
					<div className={bem(layout.element(isSeason ? 'poster' : 'still'), bem.element('image'))} />
					<div className={layout.element('details')}>
						<div className={bem.element('title')} />
						<div className={layout.element('facts')}>
							<span className={bem.element('fact')} />
							<span className={bem.element('fact')} />
							<span className={bem.element('fact', {short: true})} />
						</div>
						{!isSeason && description}
					</div>
					{isSeason && <div className={layout.element('about')}>{description}</div>}
				</div>

				<div className={bem.element('feedback')}>
					{user ? (
						<>
							<div>
								<div className={bem.element('heading')} />
								<div className={bem.element('editor')} />
							</div>
							<div>
								<div className={bem.element('heading')} />
								{[1, 2, 3].map(row => (
									<div key={row}
										className={bem.element('preview')}>
										<span className={bem.element('fact')} />
										<span className={bem.element('line')} />
									</div>
								))}
							</div>
						</>
					) : <div className={bem.element('line')} />}
				</div>

				{isSeason && (
					<div className={bem.element('episodes')}>
						<div className={bem.element('heading')} />
						{[1, 2, 3].map(row => (
							<div
								key={row}
								className={bem.element('row')}
							>
								<div className={bem.element('thumbnail')} />
								<div className={bem.element('row-details')}>
									<span className={bem.element('line', {short: true})} />
									<span className={bem.element('fact')} />
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</Skeleton>
	);
}
