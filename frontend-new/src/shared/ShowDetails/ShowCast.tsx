import type {RefObject} from 'react';
import {useBem, useDispatch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import CastModal from '../../modals/CastModal';
import PersonCard, {type IPersonCardItem} from '../PersonCard';
import './show-cast.scss';

interface ShowCastProps {
	people: IPersonCardItem[];
	fallback?: string;
	mediaName: string;
	pageRef: RefObject<HTMLDivElement | null>;
}

export default function ShowCast({people, fallback, mediaName, pageRef}: ShowCastProps) {
	const bem = useBem('show-cast');
	const dispatch = useDispatch();
	if (!people.length && !fallback) {return null;}
	const visible = people.slice(0, 8);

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
			{visible.length ? (
				<div className={bem.element('list')}>
					{visible.map(person => <PersonCard key={person.id} person={person} />)}
				</div>
			) : <p>{fallback}</p>}
		</section>
	);
}
