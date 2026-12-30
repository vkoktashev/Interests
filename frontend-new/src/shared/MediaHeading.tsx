import {FaPencilAlt} from 'react-icons/fa';
import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';

import './media-heading.scss';

const models = {
	game: {app: 'games', label: 'Редактировать игру'},
	movie: {app: 'movies', label: 'Редактировать фильм'},
	show: {app: 'shows', label: 'Редактировать сериал'},
	season: {app: 'shows', label: 'Редактировать сезон'},
	episode: {app: 'shows', label: 'Редактировать серию'},
	person: {app: 'people', label: 'Редактировать человека'},
};

interface IMediaHeadingProps {
	model: keyof typeof models;
	objectId?: number;
	children: string;
}

export default function MediaHeading({model, objectId, children}: IMediaHeadingProps) {
	const bem = useBem('media-heading');
	const {app, label} = models[model];
	const canEdit = useSelector(state => getUser(state)?.permissions?.includes(`${app}.change_${model}`));
	const heading = <h1>{children}</h1>;

	if (!objectId || !canEdit) {
		return heading;
	}

	return (
		<div className={bem.block()}>
			{heading}
			<a
				className={bem.element('edit')}
				href={`https://django-admin.your-interests.ru/admin/${app}/${model}/${objectId}/change/`}
				target='_blank'
				rel='noreferrer'
				aria-label={label}
				title={label}
			>
				<FaPencilAlt aria-hidden />
			</a>
		</div>
	);
}
