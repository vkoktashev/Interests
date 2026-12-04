import React from 'react';
import {useBem} from 'application/hooks';
import Loader from 'ui/Loader/Loader';
import Modal from 'ui/Modal/Modal';
import {IModalProps} from 'ui/Modal/Modal';

import PersonLink from '../../shared/PersonLink';
import {usePersonalityTopQuery} from '../../routes/UserPage/profileApi';
import type {TPersonalityTopType} from '../../routes/UserPage/profileApi';

import './personality-top-modal.scss';

interface IPersonalityTopModalProps extends IModalProps {
	userId: number;
	topType: TPersonalityTopType;
	title: string;
	emptyLabel: string;
	withPersonLinks?: boolean;
}

export default function PersonalityTopModal(props: IPersonalityTopModalProps) {
	const bem = useBem('personality-top-modal');
	const {currentData: data, isLoading, isError} = usePersonalityTopQuery({userId: props.userId, type: props.topType});
	const results = data?.results || [];

	return (
		<Modal
			{...props}
			size='md'
			title={props.title}
			className={bem.block()}
			onClose={props.onClose}
		>
			<div className={bem.element('body')}>
				{isLoading && !data ? (
					<div className={bem.element('state')}><Loader /></div>
				) : isError ? (
					<div className={bem.element('state')}>Не удалось загрузить рейтинг</div>
				) : results.length > 0 ? (
					<div className={bem.element('list')}>
						{results.map((item, index) => (
							<div className={bem.element('row')} key={`${item.id || item.name}-${index}`}>
								<span className={bem.element('position')}>{index + 1}</span>
								<div className={bem.element('name')}>
									{props.withPersonLinks && item.id ? (
										<div onClick={props.onClose}>
											<PersonLink id={item.id} name={item.name} />
										</div>
									) : item.name}
								</div>
								<span className={bem.element('points')}>{item.points} баллов</span>
							</div>
						))}
					</div>
				) : (
					<div className={bem.element('state')}>{props.emptyLabel}</div>
				)}
			</div>
		</Modal>
	);
}
