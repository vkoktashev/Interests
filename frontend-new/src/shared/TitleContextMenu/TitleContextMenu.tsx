import {type ReactNode, useLayoutEffect, useRef, useState} from 'react';
import {LuArrowLeft, LuChevronRight, LuCircleCheck, LuCopy, LuExternalLink, LuListPlus, LuX} from 'react-icons/lu';

import {useTitleContextQuery} from 'api/mediaApi';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import RatingStar from 'shared/Rating/RatingStar';
import useSerialUpdates from 'hooks/useSerialUpdates';
import LoginForm from 'modals/LoginForm';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import useMobileNavigation from 'shared/app/useMobileNavigation';
import {showNotification} from 'shared/notifications';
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

function TrackingChoices({target, panel, close, current, score}: {
	target: Target,
	panel: 'status' | 'score',
	close: () => void,
	current?: string,
	score: number,
}) {
	const bem = useBem('title-context-menu');
	const {sendUpdate} = useSerialUpdates(target, {action: 'context'});
	const [saving, setSaving] = useState(false);
	const statuses = MEDIA_STATUSES[target.type];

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
		if (!current) {return <div className={bem.element('state')} role='status'>Загрузка…</div>;}
		if (current === statuses[0]) {
			return <div className={bem.element('state')}>Чтобы поставить оценку, сначала измените статус «{current}».</div>;
		}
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
					disabled={saving || !current}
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

function TitleMenu({context, onClosed}: {context: TitleContext, onClosed: () => void}) {
	const bem = useBem('title-context-menu');
	const dispatch = useDispatch();
	const user = useSelector(getUser);
	const mobile = useMobileNavigation();
	const sheet = mobile || context.touch;
	const [open, setOpen] = useState(true);
	const close = () => setOpen(false);
	const [panel, setPanel] = useState<Panel>();
	const previousHeight = useRef(0);
	const panelBody = useRef<HTMLDivElement>(null);
	const panelTap = useRef<{x: number, y: number, time: number} | null>(null);
	const content = useRef<HTMLDivElement>(null);

	function switchPanel(next?: Panel) {
		previousHeight.current = content.current?.offsetHeight ?? 0;
		setPanel(next);
	}

	useLayoutEffect(() => {
		const menu = content.current;
		const body = panelBody.current;
		if (!menu || !body || !previousHeight.current) return;

		// Changing panels removes the focused item. Keep arrow navigation in the menu.
		menu.scrollTo(0, 0);
		menu.focus({preventScroll: true});
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const timing = {duration: 200, easing: 'cubic-bezier(.22, .75, .25, 1)'};
		const resize = menu.animate(
			[{height: `${previousHeight.current}px`}, {height: `${menu.offsetHeight}px`}],
			timing,
		);
		const slide = body.animate(
			[{opacity: 0, transform: `translateX(${panel ? 18 : -18}px)`}, {opacity: 1, transform: 'none'}],
			timing,
		);
		return () => {
			resize.cancel();
			slide.cancel();
		};
	}, [panel]);

	const {link, href, x, y, target} = context;
	const {currentData, isError, refetch} = useTitleContextQuery(target, {skip: !user?.id});
	const name = currentData?.name || link.title || link.getAttribute('aria-label') || link.querySelector('img')?.alt;
	const placeholder = isError ? 'Недоступно' : '…';
	const score = currentData ? (currentData.score > 0 ? `${currentData.score} / 10` : 'Без оценки') : placeholder;
	const container = link.closest<HTMLElement>('[role="dialog"]') || undefined;
	const isEpisodeOrSeason = target.type === 'show' && link.pathname.includes('/season/');

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(href);
			showNotification('Ссылка скопирована', 'success', {timeOut: 2500});
		} catch {
			showNotification('Не удалось скопировать ссылку', 'error');
		}
	}

	function renderPanel(action: Panel) {
		if (isError && !currentData) {return <Retry retry={refetch} />;}
		return (
			<>
				{!sheet && name && <div className={bem.element('name')}>{name}</div>}
				{action === 'collections'
					? <CollectionChoices target={target} collections={currentData?.collections} />
					: <TrackingChoices target={target} panel={action} close={close}
						current={currentData?.status} score={currentData?.score ?? 0} />}
			</>
		);
	}

	function renderAction(action: Panel, label: string, icon: ReactNode, value?: string) {
		const trigger = (
			<>
				{icon}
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
		if (sheet) {
			return (
				<DropdownMenuItem onClick={event => {
					event.preventDefault();
					panelTap.current = {x: event.clientX, y: event.clientY, time: event.timeStamp};
					switchPanel(action);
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
					{renderPanel(action)}
				</DropdownMenuSubContent>
			</DropdownMenuSub>
		);
	}

	return (
		<DropdownMenu open={open} modal={sheet} onOpenChange={setOpen}>
			<DropdownMenuTrigger asChild>
				<span className={bem.element('anchor')} style={sheet ? {left: '50%', bottom: 0} : {left: x, top: y}} aria-hidden='true' />
			</DropdownMenuTrigger>
			<DropdownMenuContent
				ref={content}
				data-title-menu=''
				className={bem.block({sheet})}
				container={container}
				side={sheet ? 'top' : 'bottom'}
				align={sheet ? 'center' : 'start'}
				avoidCollisions={!sheet}
				sideOffset={sheet ? 0 : 3}
				collisionPadding={10}
				aria-label='Действия с тайтлом'
				onPointerUpCapture={event => {
					// Radix simulates a click when a press starts outside an item and ends over it.
					// The sheet can appear under the pointer before the opening gesture ends.
					if (sheet || event.button === 2) {event.preventDefault();}
				}}
				onClickCapture={event => {
					// A second tap in the same spot can hit a status that just replaced the trigger.
					const tap = panelTap.current;
					panelTap.current = null;
					if (panel && tap && event.detail && event.timeStamp - tap.time < 300
						&& Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 16) {
						event.preventDefault();
						event.stopPropagation();
					}
				}}
				onEscapeKeyDown={() => link.focus({preventScroll: true})}
				onCloseAutoFocus={event => {
					event.preventDefault();
					onClosed();
				}}
			>
				{sheet && (
					<div className={bem.element('header')}>
						{panel && (
							<DropdownMenuItem aria-label='Назад' onClick={event => {
								event.preventDefault();
								switchPanel();
							}}>
								<LuArrowLeft aria-hidden />
							</DropdownMenuItem>
						)}
						<span className={bem.element('heading')}>{name || 'Действия с тайтлом'}</span>
						<DropdownMenuItem aria-label='Закрыть меню'>
							<LuX aria-hidden />
						</DropdownMenuItem>
					</div>
				)}
				<div ref={panelBody}>
					{sheet && panel ? renderPanel(panel) : (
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
							{renderAction('status', isEpisodeOrSeason ? 'Сменить статус сериала' : 'Сменить статус', <LuCircleCheck aria-hidden />, currentData?.status ?? placeholder)}
							{renderAction('score', isEpisodeOrSeason ? 'Оценить сериал' : 'Поставить оценку', <RatingStar filled={currentData?.score > 0} />, score)}
							{renderAction('collections', isEpisodeOrSeason ? 'Добавить сериал в подборку' : 'Добавить в подборку', <LuListPlus aria-hidden />)}
						</>
					)}
				</div>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export default function TitleContextMenu() {
	const {context, close} = useTitleContext();
	return context ? <TitleMenu key={context.key} context={context} onClosed={close} /> : null;
}
