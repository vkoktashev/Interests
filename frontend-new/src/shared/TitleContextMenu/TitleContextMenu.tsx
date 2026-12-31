import {useEffect, useRef, useState} from 'react';
import {LuArrowLeft, LuChevronRight, LuCircleCheck, LuCopy, LuExternalLink, LuListPlus, LuStar} from 'react-icons/lu';

import {useMediaDetailQuery, useMediaUserInfoQuery} from 'api/mediaApi';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import useSerialUpdates from 'hooks/useSerialUpdates';
import LoginForm from 'modals/LoginForm';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {showNotification} from 'reducers/notifications';
import {ScoreChoices} from 'shared/Rating/ResponsiveRating';
import {CollectionChoices} from 'shared/AddToCollectionButton/AddToCollectionButton';
import {MEDIA_STATUSES} from 'shared/mediaStatus';
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from 'ui/DropdownMenu/DropdownMenu';

import useTitleContext, {type TitleContext} from './useTitleContext';
import './title-context-menu.scss';

type Panel = 'status' | 'score' | 'collections';
type Target = TitleContext['target'];

function Retry({retry}: {retry: () => void}) {
	return (
		<DropdownMenuItem onSelect={event => {
			event.preventDefault();
			retry();
		}}>
			Не удалось загрузить. Повторить
		</DropdownMenuItem>
	);
}

function TrackingChoices({target, panel, close}: {target: Target, panel: 'status' | 'score', close: () => void}) {
	const bem = useBem('title-context-menu');
	const {currentData, isError, refetch} = useMediaUserInfoQuery(target);
	const {sendUpdate} = useSerialUpdates(target);
	const [saving, setSaving] = useState(false);
	if (isError) {return <Retry retry={refetch} />;}
	if (!currentData) {return <div className={bem.element('state')} role='status'>Загрузка…</div>;}

	const statuses = MEDIA_STATUSES[target.type];
	const current = currentData.user_info?.status || statuses[0];

	async function save(event: Event, update: {status: string} | {score: number}) {
		event.preventDefault();
		setSaving(true);
		try {
			await sendUpdate(update, {notify: true});
			close();
		} catch {
			// The shared update queue reports save failures.
			setSaving(false);
		}
	}

	if (panel === 'score') {
		if (current === statuses[0]) {
			return <div className={bem.element('state')}>Чтобы поставить оценку, сначала измените статус «{current}».</div>;
		}
		const score = currentData.user_info?.score ?? 0;
		return (
			<ScoreChoices
				score={score}
				disabled={saving}
				onChange={(value, event) => {
					if (value !== score) {void save(event, {score: value});}
				}}
			/>
		);
	}

	return (
		<>
			{statuses.map(status => (
				<DropdownMenuCheckboxItem
					key={status}
					checked={current === status}
					disabled={saving}
					onSelect={event => {
						if (current !== status) {void save(event, {status});}
					}}
				>
					{status}
				</DropdownMenuCheckboxItem>
			))}
		</>
	);
}

function TitleActions({target, panel, close}: {target: Target, panel: Panel, close: () => void}) {
	const bem = useBem('title-context-menu');
	// Search results may not exist locally yet. The detail endpoint resolves the
	// external ID or slug and returns the local ID required by collections.
	const {currentData: media, isError, refetch} = useMediaDetailQuery(target);
	if (isError) {return <Retry retry={refetch} />;}
	if (!media) {return <div className={bem.element('state')} role='status'>Загрузка…</div>;}
	const objectId = target.type === 'game' ? media.id : media.object_id;
	const resolved = target.type === 'game' && media.slug ? {...target, id: media.slug} : target;
	return (
		<>
			<div className={bem.element('name')}>{media.name || media.original_name}</div>
			{panel === 'collections'
				? <CollectionChoices mediaType={target.type} objectId={objectId} />
				: <TrackingChoices target={resolved} panel={panel} close={close} />}
		</>
	);
}

function TitleMenu({context, close}: {context: TitleContext, close: () => void}) {
	const bem = useBem('title-context-menu');
	const dispatch = useDispatch();
	const user = useSelector(getUser);
	const [panel, setPanel] = useState<Panel>();
	const content = useRef<HTMLDivElement>(null);
	useEffect(() => {
		// Changing panels removes the focused item. Keep arrow navigation in the menu.
		content.current?.focus({preventScroll: true});
	}, [panel]);
	const {link, href, x, y, target} = context;
	const {currentData, isError} = useMediaUserInfoQuery(target, {skip: !user?.id});
	const info = currentData?.user_info;
	const placeholder = isError ? 'Недоступно' : '…';
	const status = currentData ? info?.status || MEDIA_STATUSES[target.type][0] : placeholder;
	const score = currentData ? (info?.score > 0 ? `${info.score} / 10` : 'Без оценки') : placeholder;
	const container = link.closest<HTMLElement>('dialog[open], [role="dialog"]') || undefined;
	const isEpisodeOrSeason = target.type === 'show' && link.pathname.includes('/season/');

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(href);
			dispatch(showNotification('Ссылка скопирована', 'success', {timeOut: 2500}));
		} catch {
			dispatch(showNotification('Не удалось скопировать ссылку', 'error'));
		}
	}

	function renderAction(action: Panel, label: string, Icon: typeof LuListPlus, value?: string) {
		const trigger = (
			<>
				<Icon aria-hidden />
				<span className={bem.element('label')}>{label}</span>
				{user?.id && value && <span className={bem.element('value')}>{value}</span>}
				{user?.id && <LuChevronRight className={bem.element('arrow')} aria-hidden />}
			</>
		);
		if (!user?.id) {
			return (
				<DropdownMenuItem onSelect={() => {
					if (container instanceof HTMLDialogElement) {
						container.dispatchEvent(new Event('cancel', {cancelable: true}));
					}
					dispatch(openModal(LoginForm));
				}}>
					{trigger}
				</DropdownMenuItem>
			);
		}
		if (context.touch) {
			return (
				<DropdownMenuItem onSelect={event => {
					event.preventDefault();
					setPanel(action);
				}}>
					{trigger}
				</DropdownMenuItem>
			);
		}
		return (
			<DropdownMenuSub>
				<DropdownMenuSubTrigger>{trigger}</DropdownMenuSubTrigger>
				<DropdownMenuSubContent
					data-title-menu=''
					className={bem.block({submenu: true})}
					container={container}
					sideOffset={10}
					alignOffset={-6}
					collisionPadding={10}
					sticky='always'
					aria-label={label}
				>
					<TitleActions panel={action} target={target} close={close} />
				</DropdownMenuSubContent>
			</DropdownMenuSub>
		);
	}

	return (
		<DropdownMenu open modal={false} onOpenChange={open => {if (!open) {close();}}}>
			<DropdownMenuTrigger asChild>
				<span className={bem.element('anchor')} style={{left: x, top: y}} aria-hidden='true' />
			</DropdownMenuTrigger>
			<DropdownMenuContent
				ref={content}
				data-title-menu=''
				className={bem.block()}
				container={container}
				align='start'
				sideOffset={3}
				collisionPadding={10}
				aria-label='Действия с тайтлом'
				onEscapeKeyDown={() => link.focus({preventScroll: true})}
				onCloseAutoFocus={event => event.preventDefault()}
			>
				{panel ? (
					<>
						<DropdownMenuItem onSelect={event => {
							event.preventDefault();
							setPanel(undefined);
						}}>
							<LuArrowLeft aria-hidden /> Назад
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<TitleActions panel={panel} target={target} close={close} />
					</>
				) : (
					<>
						<DropdownMenuItem asChild>
							<a href={href} target='_blank' rel='noopener noreferrer'>
								<LuExternalLink aria-hidden /> Открыть в новой вкладке
							</a>
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={copyLink}>
							<LuCopy aria-hidden /> Копировать ссылку
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						{renderAction('status', isEpisodeOrSeason ? 'Сменить статус сериала' : 'Сменить статус', LuCircleCheck, status)}
						{renderAction('score', isEpisodeOrSeason ? 'Оценить сериал' : 'Поставить оценку', LuStar, score)}
						{renderAction('collections', isEpisodeOrSeason ? 'Добавить сериал в подборку' : 'Добавить в подборку', LuListPlus)}
					</>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export default function TitleContextMenu() {
	const {context, close} = useTitleContext();
	return context ? <TitleMenu key={context.href} context={context} close={close} /> : null;
}
