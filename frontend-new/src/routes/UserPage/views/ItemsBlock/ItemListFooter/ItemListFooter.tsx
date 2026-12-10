import {useId} from 'react';

import {useBem} from 'application/hooks';
import Pagination from 'ui/Pagination/Pagination';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';

import {PAGE_SIZES} from '../listQuery';
import './item-list-footer.scss';

import type {ComponentProps, ReactNode} from 'react';

interface IItemListFooterProps {
	list: ComponentProps<typeof Pagination>['list'],
	compact: boolean,
	onPageChange: (page: number) => void,
	onPageSizeChange: (size: number) => void,
	csvLink?: ReactNode,
}

export default function ItemListFooter({list, compact, onPageChange, onPageSizeChange, csvLink}: IItemListFooterProps) {
	const bem = useBem('item-list-footer');
	const pageSizeId = useId();

	return (
		<div className={bem.block()}>
			<div className={bem.element('actions')}>
				<div className={bem.element('page-size')}>
					<label htmlFor={pageSizeId}>На странице</label>
					<Select
						value={String(list.pageSize)}
						onValueChange={value => onPageSizeChange(Number(value))}
					>
						<SelectTrigger id={pageSizeId}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{PAGE_SIZES.map(size => (
								<SelectItem
									key={size}
									value={String(size)}
								>
									{size}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				{csvLink}
			</div>
			<Pagination
				showSteps
				aroundCount={compact ? 1 : 3}
				list={list}
				onChange={onPageChange}
			/>
		</div>
	);
}
