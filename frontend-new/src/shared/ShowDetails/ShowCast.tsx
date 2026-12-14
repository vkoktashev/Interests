import type {RefObject} from 'react';
import {useBem, useDispatch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import CastModal from '../../modals/CastModal';
import PersonCard, {type IPersonCardItem} from '../PersonCard';
import './show-cast.scss';

interface ShowCastProps {
	people: IPersonCardItem[];
	mediaName: string;
	pageRef: RefObject<HTMLDivElement | null>;
}

export default function ShowCast({people, mediaName, pageRef}: ShowCastProps) {
	const bem = useBem('show-cast');
	const dispatch = useDispatch();
	const visible = people.slice(0, 7);

	return (
		<section className={bem.block()}>
			<div className={bem.element('head')}>
				<h2>В ролях</h2>
				{people.length > visible.length && (
					<button type='button' onClick={() => dispatch(openModal(CastModal, {
						people,
						mediaName,
						pageWidth: pageRef.current?.getBoundingClientRect().width,
					}))}>
						Все актёры ({people.length})
					</button>
				)}
			</div>
			<div className={bem.element('list')}>
				{visible.map(person => <PersonCard key={person.id} person={person} compact />)}
			</div>
		</section>
	);
}
