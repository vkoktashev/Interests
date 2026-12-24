import {useState} from 'react';

import {useBem} from 'application/hooks';
import Modal, {type IModalProps} from 'ui/Modal/Modal';
import Pagination from 'ui/Pagination/Pagination';
import RequestState from 'ui/RequestState/RequestState';

import {usePersonalityTopQuery, type TPersonalityTopType} from '../../routes/UserPage/profileApi';
import TopPersonalities from '../../routes/UserPage/views/StatisticsBlock/TopPersonalities/TopPersonalities';
import './personality-top-modal.scss';

interface IPersonalityTopModalProps extends IModalProps {
	userId: number;
	topType: TPersonalityTopType;
	title: string;
	emptyLabel: string;
}

export default function PersonalityTopModal(props: IPersonalityTopModalProps) {
	const bem = useBem('personality-top-modal');
	const [page, setPage] = useState(1);
	const {currentData: data, isError, refetch} = usePersonalityTopQuery({
		userId: props.userId,
		type: props.topType,
		page,
	});

	return (
		<Modal {...props} size='md' className={bem.block()}>
			<div className={bem.element('body')}>
				{isError ? (
					<RequestState status='error' message='Не удалось загрузить рейтинг' onRetry={refetch} />
				) : !data ? (
					<RequestState status='loading' />
				) : (
					<>
						<div className={bem.element('list')} key={data.page}>
							<TopPersonalities
								userId={props.userId}
								topType={props.topType}
								chartData={data.results}
								emptyLabel={props.emptyLabel}
								offset={(data.page - 1) * data.page_size}
								onNavigate={props.onClose}
							/>
						</div>
						<Pagination
							list={{page: data.page, pageSize: data.page_size, total: data.total}}
							onChange={setPage}
							aroundCount={1}
							showSteps
						/>
					</>
				)}
			</div>
		</Modal>
	);
}
